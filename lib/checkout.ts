import "server-only"

import { sql } from "@/lib/db"

export type PublicCheckoutField = {
  field_key: string
  label: string
  field_type: "text" | "email" | "tel" | "number" | "select" | "textarea"
  is_required: boolean
  options: string[]
}

type CheckoutFieldRow = Omit<PublicCheckoutField, "options"> & { options: unknown }
type SubjectRow = { id: number; title: string; price: number | string; exam_date: Date | string | null; uses_exam_activation: boolean }

function parseOptions(options: unknown): string[] {
  if (Array.isArray(options)) return options.filter((option): option is string => typeof option === "string")
  if (typeof options !== "string") return []
  try {
    const parsed: unknown = JSON.parse(options)
    return Array.isArray(parsed) ? parsed.filter((option): option is string => typeof option === "string") : []
  } catch {
    return []
  }
}

export async function getPublicCheckoutFields(categoryId?: number): Promise<PublicCheckoutField[]> {
  try {
    const fields = await sql`
      SELECT field_key, label, field_type, is_required, options
      FROM public.exam_checkout_fields
      WHERE is_active = TRUE AND (category_id IS NULL OR category_id = ${categoryId ?? -1})
      ORDER BY sort_order, created_at
    ` as CheckoutFieldRow[]
    return fields.map((field) => ({ ...field, options: parseOptions(field.options) }))
  } catch {
    return []
  }
}

export async function getExamBundle(subcategoryId: number) {
  if (!Number.isSafeInteger(subcategoryId) || subcategoryId <= 0) return null
  try {
    const [subcategory] = await sql`
      SELECT sc.id, sc.name, c.id AS category_id, c.name AS category_name, c.slug AS category_slug, bp.price
      FROM public.exam_subcategories sc
      JOIN public.exam_categories c ON c.id = sc.category_id
      LEFT JOIN public.exam_subcategory_bundle_prices bp ON bp.subcategory_id = sc.id
      WHERE sc.id = ${subcategoryId} LIMIT 1
    ` as { id: number; name: string; category_id: number; category_name: string; category_slug: string; price: number | string | null }[]
    if (!subcategory || subcategory.price == null) return null
    const subjects = await sql`
      SELECT s.id, s.title, s.price, s.exam_date, s.uses_exam_activation
      FROM public.subjects s
      WHERE s.subcategory_id = ${subcategoryId}
      ORDER BY s.title ASC
    ` as SubjectRow[]
    const total = Number(subcategory.price)
    if (!subjects.length || !Number.isFinite(total) || total <= 0) return null
    return { subcategory, category: { id: subcategory.category_id, name: subcategory.category_name, slug: subcategory.category_slug }, subjects, total }
  } catch {
    return null
  }
}
