import "server-only"

import { sql } from "@/lib/db"

export type PublicCheckoutField = {
  field_key: string
  label: string
  field_type: "text" | "email" | "tel" | "select" | "textarea"
  is_required: boolean
  options: string[]
}

type CheckoutFieldRow = Omit<PublicCheckoutField, "options"> & { options: unknown }
type SubjectRow = { id: number; title: string; price: number | string }
type ExamCategoryRow = { id: number; name: string; slug: string }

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

export async function getPublicCheckoutFields(): Promise<PublicCheckoutField[]> {
  try {
    const fields = await sql`
      SELECT field_key, label, field_type, is_required, options
      FROM public.exam_checkout_fields
      WHERE is_active = TRUE
      ORDER BY sort_order, created_at
    ` as CheckoutFieldRow[]
    return fields.map((field) => ({ ...field, options: parseOptions(field.options) }))
  } catch {
    return []
  }
}

export async function getExamBundle(categoryId: number) {
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) return null
  try {
    const [category] = await sql`
      SELECT id, name, slug FROM public.exam_categories WHERE id = ${categoryId} LIMIT 1
    ` as ExamCategoryRow[]
    if (!category) return null

    const subjects = await sql`
      SELECT s.id, s.title, s.price
      FROM public.subjects s
      JOIN public.exam_subcategories sc ON sc.id = s.subcategory_id
      WHERE sc.category_id = ${categoryId}
      ORDER BY s.title ASC
    ` as SubjectRow[]
    if (!subjects.length) return null

    const total = subjects.reduce((sum, subject) => sum + Number(subject.price), 0)
    if (!Number.isFinite(total) || total <= 0) return null
    return { category, subjects, total }
  } catch {
    return null
  }
}
