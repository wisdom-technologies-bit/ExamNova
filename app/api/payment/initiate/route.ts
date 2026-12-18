import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { sql } from "@/lib/db"

type CheckoutField = {
  field_key: string
  label: string
  field_type: "text" | "email" | "tel" | "select" | "textarea"
  is_required: boolean
  options: string[] | string
}

function normalizeOptions(options: CheckoutField["options"]): string[] {
  if (Array.isArray(options)) return options.filter((option) => typeof option === "string")
  try {
    const parsed = JSON.parse(options)
    return Array.isArray(parsed) ? parsed.filter((option) => typeof option === "string") : []
  } catch {
    return []
  }
}

function validateCustomFields(definitions: CheckoutField[], input: unknown) {
  if (input === undefined || input === null) input = {}
  if (typeof input !== "object" || Array.isArray(input)) return null

  const provided = input as Record<string, unknown>
  const allowedKeys = new Set(definitions.map((field) => field.field_key))
  if (Object.keys(provided).some((key) => !allowedKeys.has(key))) return null

  const values: Record<string, string> = {}
  for (const field of definitions) {
    const rawValue = provided[field.field_key]
    const value = typeof rawValue === "string" ? rawValue.trim() : ""
    if (field.is_required && !value) return null
    if (!value) continue
    const maxLength = field.field_type === "textarea" ? 1000 : 200
    if (value.length > maxLength) return null
    if (field.field_type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null
    if (field.field_type === "tel" && !/^\+?[0-9 ()-]{7,25}$/.test(value)) return null
    if (field.field_type === "select" && !normalizeOptions(field.options).includes(value)) return null
    values[field.field_key] = value
  }
  return values
}

function getNigeriaStartDate(value: unknown) {
  if (typeof value !== "string" || !value) return new Date()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split("-").map(Number)
  const localDate = new Date(Date.UTC(year, month - 1, day))
  if (localDate.getUTCFullYear() !== year || localDate.getUTCMonth() !== month - 1 || localDate.getUTCDate() !== day) return null

  const now = new Date()
  const todayInNigeria = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now)
  if (value < todayInNigeria) return null
  const maxDate = new Date(now)
  maxDate.setUTCFullYear(maxDate.getUTCFullYear() + 2)
  const maxNigeriaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(maxDate)
  if (value > maxNigeriaDate) return null

  if (value === todayInNigeria) return now
  return new Date(Date.UTC(year, month - 1, day, -1, 0, 0))
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    if (body?.itemType !== undefined && body.itemType !== "subject" && body.itemType !== "bundle") {
      return NextResponse.json({ error: "Invalid purchase type" }, { status: 400 })
    }
    const itemType = body?.itemType === "bundle" ? "bundle" : "subject"
    const subjectId = Number(body?.subjectId)
    const categoryId = Number(body?.categoryId)
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : ""
    const activationDate = getNigeriaStartDate(body?.activationDate)

    if (
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      fullName.length < 2 || fullName.length > 120 || !activationDate ||
      (itemType === "subject" && (!Number.isSafeInteger(subjectId) || subjectId <= 0)) ||
      (itemType === "bundle" && (!Number.isSafeInteger(categoryId) || categoryId <= 0))
    ) {
      return NextResponse.json({ error: "Please provide valid checkout details" }, { status: 400 })
    }

    const checkoutFields = await sql`
      SELECT field_key, label, field_type, is_required, options
      FROM public.exam_checkout_fields
      WHERE is_active = TRUE
      ORDER BY sort_order, created_at
    ` as CheckoutField[]
    const customFields = validateCustomFields(checkoutFields, body?.customFields)
    if (!customFields) return NextResponse.json({ error: "Please check the additional checkout fields" }, { status: 400 })

    let items: Array<{ subject_id: number; amount_minor: number }>
    let resolvedCategoryId: number | null = null

    if (itemType === "subject") {
      const [subject] = await sql`
        SELECT id, price FROM public.subjects WHERE id = ${subjectId} LIMIT 1
      `
      const amountMinor = Math.round(Number(subject?.price) * 100)
      if (!subject || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
        return NextResponse.json({ error: "This subject is unavailable for purchase" }, { status: 404 })
      }
      items = [{ subject_id: Number(subject.id), amount_minor: amountMinor }]
    } else {
      const [category] = await sql`
        SELECT id FROM public.exam_categories WHERE id = ${categoryId} LIMIT 1
      `
      if (!category) return NextResponse.json({ error: "This exam is unavailable" }, { status: 404 })
      const subjects = await sql`
        SELECT s.id, s.price
        FROM public.subjects s
        JOIN public.exam_subcategories sc ON sc.id = s.subcategory_id
        WHERE sc.category_id = ${categoryId}
        ORDER BY s.id
      ` as Array<{ id: number; price: number | string }>
      items = subjects.map((subject: { id: number; price: number | string }) => ({
        subject_id: Number(subject.id),
        amount_minor: Math.round(Number(subject.price) * 100),
      }))
      if (!items.length || items.some((item) => !Number.isSafeInteger(item.amount_minor) || item.amount_minor <= 0)) {
        return NextResponse.json({ error: "This exam has no purchasable subjects" }, { status: 404 })
      }
      resolvedCategoryId = Number(category.id)
    }

    const amountMinor = items.reduce((sum, item) => sum + item.amount_minor, 0)
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > 100_000_000) {
      return NextResponse.json({ error: "Order total is outside the supported range" }, { status: 400 })
    }

    const secretKey = process.env.SQUADCO_SECRET_KEY
    if (!secretKey) return NextResponse.json({ error: "Payment service is not configured" }, { status: 503 })

    const orderReference = `EXAMNOVA-${randomUUID()}`
    const [order] = await sql`
      WITH new_order AS (
        INSERT INTO public.exam_orders
          (order_reference, user_email, full_name, item_type, subject_id, category_id,
           amount_minor, currency, access_starts_at, access_duration_hours, custom_fields)
        VALUES
          (${orderReference}, ${email}, ${fullName}, ${itemType}, ${itemType === "subject" ? items[0].subject_id : null},
           ${resolvedCategoryId}, ${amountMinor}, 'NGN', ${activationDate.toISOString()}, 24, ${JSON.stringify(customFields)}::jsonb)
        RETURNING id
      ), new_items AS (
        INSERT INTO public.exam_order_items (order_id, subject_id, amount_minor)
        SELECT new_order.id, item.subject_id, item.amount_minor
        FROM new_order
        CROSS JOIN jsonb_to_recordset(${JSON.stringify(items)}::jsonb) AS item(subject_id INTEGER, amount_minor BIGINT)
        RETURNING order_id
      ), new_fulfillment AS (
        INSERT INTO public.exam_order_fulfillments (order_id)
        SELECT id FROM new_order
        RETURNING order_id
      )
      SELECT new_order.id
      FROM new_order
      JOIN new_fulfillment ON new_fulfillment.order_id = new_order.id
      LIMIT 1
    `

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.examnova.name.ng"
    const providerResponse = await fetch("https://api.squadco.com/payment/initiate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secretKey}` },
      body: JSON.stringify({
        amount: amountMinor,
        email,
        currency: "NGN",
        initiate_type: "checkout",
        transaction_ref: orderReference,
        customer: { name: fullName, email },
        metadata: { orderReference, itemType, subjectId: itemType === "subject" ? items[0].subject_id : undefined, categoryId: resolvedCategoryId ?? undefined },
        callback_url: `${appUrl}/api/webhooks/squadco`,
        return_url: `${appUrl}/payment/success?reference=${encodeURIComponent(orderReference)}`,
      }),
      cache: "no-store",
    })

    if (!providerResponse.ok) {
      await sql`UPDATE public.exam_orders SET status = 'failed' WHERE id = ${order.id} AND status = 'pending'`
      return NextResponse.json({ error: "Payment could not be started" }, { status: 502 })
    }

    const providerData = await providerResponse.json()
    const checkoutUrl = providerData?.data?.checkout_url
    let checkoutHost = ""
    try {
      checkoutHost = new URL(checkoutUrl).hostname
    } catch {
      checkoutHost = ""
    }
    if (!checkoutUrl || !(checkoutHost === "squadco.com" || checkoutHost.endsWith(".squadco.com"))) {
      return NextResponse.json({ error: "Payment provider returned an invalid checkout URL" }, { status: 502 })
    }

    return NextResponse.json(
      { checkout_url: checkoutUrl, transaction_ref: orderReference },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch {
    return NextResponse.json({ error: "Unable to start checkout right now" }, { status: 500 })
  }
}
