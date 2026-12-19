import "server-only"

import { randomInt } from "node:crypto"
import { sql } from "@/lib/db"
import { sendEmail } from "@/lib/email"
import { formatNaira } from "@/lib/utils"
import type { SquadTransaction } from "@/lib/payment"

const PIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

type FulfillmentRow = {
  id: number
  user_email: string
  subject_id: number
  amount: number | string
  pin_id: number
  transaction_reference: string
  status: string
  created_at: Date | string
  pin_code: string
  bundle_pin_code: string | null
  starts_at: Date | string
  expires_at: Date | string
  subject_title: string
}

type FulfillmentOutcome =
  | { success: true; payments: FulfillmentRow[]; pins: FulfillmentRow[] }
  | { success: false; error: string }

function generateSecurePin(length = 8) {
  return Array.from({ length }, () => PIN_ALPHABET[randomInt(PIN_ALPHABET.length)]).join("")
}

function escapeHtml(value: string) {
  return value.replace(/[&<>\"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;", "'": "&#39;",
  })[character] ?? character)
}

function readTransactionAmount(transaction: SquadTransaction) {
  const amount = Number(transaction.transaction_amount ?? transaction.amount)
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

async function getExistingFulfillment(orderId: string): Promise<FulfillmentRow[]> {
  return await sql`
    SELECT p.id, p.user_email, p.subject_id, p.amount, p.pin_id, p.transaction_reference,
           p.status, p.created_at, pin.pin_code, pin.bundle_pin_code, pin.starts_at, pin.expires_at,
           subject.title AS subject_title
    FROM public.payments p
    JOIN public.pins pin ON pin.id = p.pin_id
    JOIN public.subjects subject ON subject.id = p.subject_id
    WHERE p.order_id = ${orderId}
    ORDER BY subject.title ASC
  ` as FulfillmentRow[]
}

export async function fulfillVerifiedSquadPayment(reference: string, transaction: SquadTransaction): Promise<FulfillmentOutcome> {
  const providerReference = transaction.transaction_ref ?? transaction.transaction_reference
  const providerEmail = (transaction.email ?? transaction.customer?.email ?? "").trim().toLowerCase()
  const amountMinor = readTransactionAmount(transaction)

  if (
    transaction.transaction_status?.toLowerCase() !== "success" ||
    !providerReference || providerReference !== reference ||
    !providerEmail || !amountMinor ||
    (transaction.currency && transaction.currency.toUpperCase() !== "NGN")
  ) {
    return { success: false as const, error: "Payment details did not match" }
  }

  const [order] = await sql`
    SELECT id, order_reference, transaction_reference, user_email, full_name,
           item_type, amount_minor, currency, status, access_starts_at,
           access_duration_hours
    FROM public.exam_orders
    WHERE order_reference = ${reference}
    LIMIT 1
  `

  if (
    !order || !["subject", "bundle"].includes(order.item_type) ||
    order.user_email.toLowerCase() !== providerEmail ||
    Number(order.amount_minor) !== amountMinor || order.currency !== "NGN" ||
    (order.transaction_reference && order.transaction_reference !== providerReference)
  ) {
    return { success: false as const, error: "Payment details did not match an order" }
  }

  if (order.status === "fulfilled") {
    const existing = await getExistingFulfillment(order.id)
    return existing.length ? { success: true as const, payments: existing, pins: existing } : { success: false as const, error: "Fulfillment record unavailable" }
  }

  const orderItems = await sql`
    SELECT i.subject_id, i.amount_minor, subject.title AS subject_title
    FROM public.exam_order_items i
    JOIN public.subjects subject ON subject.id = i.subject_id
    WHERE i.order_id = ${order.id}
    ORDER BY i.subject_id ASC
  ` as Array<{ subject_id: number; amount_minor: number | string; subject_title: string }>
  if (!orderItems.length || (order.item_type === "subject" && orderItems.length !== 1)) {
    return { success: false as const, error: "Order items are unavailable" }
  }

  const [paidOrder] = await sql`
    UPDATE public.exam_orders
    SET status = 'paid',
        transaction_reference = ${providerReference},
        paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP),
        provider_payload = ${JSON.stringify({ status: transaction.transaction_status, currency: transaction.currency ?? "NGN" })}::jsonb
    WHERE id = ${order.id}
      AND amount_minor = ${amountMinor}
      AND user_email = ${providerEmail}
      AND status IN ('pending', 'paid')
      AND (transaction_reference IS NULL OR transaction_reference = ${providerReference})
    RETURNING id
  `
  if (!paidOrder) return { success: false as const, error: "Order is not payable" }

  const [claim] = await sql`
    UPDATE public.exam_order_fulfillments
    SET status = 'processing', attempts = attempts + 1, updated_at = CURRENT_TIMESTAMP
    WHERE order_id = ${order.id}
      AND attempts < 5
      AND (
        status IN ('pending', 'failed') OR
        (status = 'processing' AND updated_at < CURRENT_TIMESTAMP - INTERVAL '5 minutes')
      )
    RETURNING order_id
  `
  if (!claim) return { success: false as const, error: "Order fulfillment is already in progress" }

  try {
    const pinSeeds = orderItems.map((item: { subject_id: number }) => ({
      subject_id: item.subject_id,
      pin_code: generateSecurePin(),
    }))
    const pinSeedJson = JSON.stringify(pinSeeds)
    const bundlePinCode = order.item_type === "bundle" ? generateSecurePin(12) : null
    const fulfilled = await sql`
      WITH order_data AS (
        SELECT o.id, o.user_email, o.access_starts_at, o.access_duration_hours,
               i.subject_id, i.amount_minor, subject.exam_date, subject.uses_exam_activation,
               CASE WHEN subject.uses_exam_activation
                 THEN COALESCE(subject.exam_date::timestamp AT TIME ZONE 'Africa/Lagos', CURRENT_TIMESTAMP)
                 ELSE o.access_starts_at
               END AS pin_starts_at,
               CASE WHEN subject.uses_exam_activation THEN 24 ELSE o.access_duration_hours END AS pin_duration_hours
        FROM public.exam_orders o
        JOIN public.exam_order_items i ON i.order_id = o.id
        JOIN public.subjects subject ON subject.id = i.subject_id
        WHERE o.id = ${order.id}
      ), pin_data AS (
        SELECT od.*, seeds.pin_code
        FROM order_data od
        JOIN jsonb_to_recordset(${pinSeedJson}::jsonb) AS seeds(subject_id INTEGER, pin_code TEXT)
          ON seeds.subject_id = od.subject_id
      ), new_pins AS (
        INSERT INTO public.pins (pin_code, bundle_pin_code, subject_id, user_email, starts_at, expires_at, order_id)
        SELECT pin_code, ${bundlePinCode}, subject_id, user_email, pin_starts_at,
               pin_starts_at + make_interval(hours => pin_duration_hours), id
        FROM pin_data
        RETURNING id, pin_code, bundle_pin_code, subject_id, user_email, starts_at, expires_at
      ), new_payments AS (
        INSERT INTO public.payments
          (user_email, subject_id, amount, pin_id, transaction_reference, status, order_id)
        SELECT pd.user_email, pd.subject_id, pd.amount_minor::numeric / 100,
               pins.id, ${providerReference}, 'completed', ${order.id}
        FROM pin_data pd
        JOIN new_pins pins ON pins.subject_id = pd.subject_id
        RETURNING id, user_email, subject_id, amount, pin_id, transaction_reference, status, created_at, order_id
      ), item_updates AS (
        UPDATE public.exam_order_items items
        SET pin_id = pins.id
        FROM new_pins pins
        WHERE items.order_id = ${order.id} AND items.subject_id = pins.subject_id
        RETURNING items.id
      ), order_update AS (
        UPDATE public.exam_orders
        SET status = 'fulfilled', fulfilled_at = CURRENT_TIMESTAMP
        WHERE id = ${order.id}
        RETURNING id
      ), fulfillment_update AS (
        UPDATE public.exam_order_fulfillments
        SET status = 'fulfilled', last_error = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE order_id = ${order.id}
        RETURNING order_id
      )
      SELECT pay.id, pay.user_email, pay.subject_id, pay.amount, pay.pin_id,
             pay.transaction_reference, pay.status, pay.created_at, pin.pin_code, pin.bundle_pin_code,
             pin.starts_at, pin.expires_at, subject.title AS subject_title
      FROM new_payments pay
      JOIN new_pins pin ON pin.id = pay.pin_id
      JOIN public.subjects subject ON subject.id = pay.subject_id
      ORDER BY subject.title ASC
    ` as FulfillmentRow[]

    if (fulfilled.length !== orderItems.length) throw new Error("Order fulfillment did not complete")

    const amount = formatNaira(Number(order.amount_minor) / 100)
    const name = order.full_name || order.user_email.split("@")[0]
    const pinRows = fulfilled.map((item: { subject_title: string; pin_code: string; starts_at: Date | string; expires_at: Date | string }) => {
      const startsAt = new Date(item.starts_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })
      const expiresAt = new Date(item.expires_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })
      return `<li><strong>${escapeHtml(item.subject_title)}</strong>: ${item.pin_code} (active ${startsAt}, expires ${expiresAt})</li>`
    }).join("")

    try {
      const bundleInstructions = bundlePinCode
        ? `<p>Your shared bundle PIN is <strong>${bundlePinCode}</strong>. Enter it on the PIN page to choose from subjects that are currently active. You can also use each individual PIN below.</p>`
        : ""
      await sendEmail({
        to: order.user_email,
        subject: "Your ExamNova access PINs",
        htmlContent: `<p>Hello ${escapeHtml(name)},</p><p>Your verified order is ready.</p>${bundleInstructions}<p>Use each individual PIN for its subject:</p><ul>${pinRows}</ul><p>Order total: ${amount}</p>`,
      })
    } catch {
      // The confirmed purchase remains available on the private return page if email delivery fails.
    }

    return { success: true as const, payments: fulfilled, pins: fulfilled }
  } catch {
    await sql`
      UPDATE public.exam_order_fulfillments
      SET status = 'failed', last_error = 'Fulfillment failed', updated_at = CURRENT_TIMESTAMP
      WHERE order_id = ${order.id} AND status = 'processing'
    `
    return { success: false as const, error: "Unable to fulfill order right now" }
  }
}
