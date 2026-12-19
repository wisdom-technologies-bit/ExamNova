"use server"

import { sql } from "@/lib/db"
import { getAdminSession } from "@/lib/admin-auth"
import { revalidatePath } from "next/cache"

const FIELD_TYPES = new Set(["text", "email", "tel", "number", "select", "textarea"])

type AdminCheckoutField = {
  id: string
  field_key: string
  label: string
  field_type: "text" | "email" | "tel" | "number" | "select" | "textarea"
  is_required: boolean
  options: unknown
  is_active: boolean
  sort_order: number
  category_id: number | null
  created_at: Date | string
}

function parseFieldOptions(options: unknown): string[] {
  if (Array.isArray(options)) return options.filter((option): option is string => typeof option === "string")
  if (typeof options !== "string") return []
  try {
    const parsed: unknown = JSON.parse(options)
    return Array.isArray(parsed) ? parsed.filter((option): option is string => typeof option === "string") : []
  } catch {
    return []
  }
}

export async function getCheckoutCategoriesForAdmin() {
  if (!await getAdminSession()) return []
  try {
    return await sql`SELECT id, name FROM public.exam_categories ORDER BY name` as Array<{ id: number; name: string }>
  } catch {
    return []
  }
}

export async function getCheckoutFieldsForAdmin() {
  if (!await getAdminSession()) return []
  try {
    const fields = await sql`
      SELECT id, field_key, label, field_type, is_required, options, is_active, sort_order, category_id, created_at
      FROM public.exam_checkout_fields
      ORDER BY sort_order, created_at
    ` as AdminCheckoutField[]
    return fields.map((field) => ({ ...field, options: parseFieldOptions(field.options) }))
  } catch {
    return []
  }
}

export async function saveCheckoutField(input: {
  id?: string
  fieldKey: string
  label: string
  fieldType: string
  isRequired: boolean
  isActive: boolean
  options: string[]
  sortOrder: number
  categoryId?: number | null
}) {
  if (!await getAdminSession()) return { success: false, error: "Unauthorized" }

  const fieldKey = typeof input?.fieldKey === "string" ? input.fieldKey.trim().toLowerCase() : ""
  const label = typeof input?.label === "string" ? input.label.trim() : ""
  const fieldType = input?.fieldType
  const options = Array.isArray(input?.options) ? input.options : []
  const sortOrder = Number(input?.sortOrder)
  const categoryId = input.categoryId == null ? null : Number(input.categoryId)

  if ((categoryId !== null && (!Number.isSafeInteger(categoryId) || categoryId <= 0)) ||
      !/^[a-z][a-z0-9_]{1,63}$/.test(fieldKey) || label.length < 2 || label.length > 120 ||
      !FIELD_TYPES.has(fieldType) || typeof input.isRequired !== "boolean" ||
      typeof input.isActive !== "boolean" || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 1000 ||
      options.length > 20 || options.some((option) => typeof option !== "string" || option.trim().length < 1 || option.length > 80) ||
      (fieldType === "select" && options.length < 2) || (fieldType !== "select" && options.length > 0)) {
    return { success: false, error: "Check the field key, label, type, and options" }
  }

  try {
    if (input.id) {
      if (!/^[0-9a-f-]{36}$/i.test(input.id)) return { success: false, error: "Invalid field ID" }
      await sql`
        UPDATE public.exam_checkout_fields
        SET field_key = ${fieldKey}, label = ${label}, field_type = ${fieldType},
            is_required = ${input.isRequired}, is_active = ${input.isActive},
            options = ${JSON.stringify(options.map((option) => option.trim()))}::jsonb,
            sort_order = ${sortOrder}, category_id = ${categoryId}
        WHERE id = ${input.id}::uuid
      `
    } else {
      await sql`
        INSERT INTO public.exam_checkout_fields
          (field_key, label, field_type, is_required, is_active, options, sort_order, category_id)
        VALUES
          (${fieldKey}, ${label}, ${fieldType}, ${input.isRequired}, ${input.isActive},
           ${JSON.stringify(options.map((option) => option.trim()))}::jsonb, ${sortOrder}, ${categoryId})
      `
    }

    revalidatePath("/admin/checkout-fields")
    return { success: true }
  } catch {
    return { success: false, error: "A field with this key may already exist" }
  }
}

export async function deleteCheckoutField(id: string) {
  if (!await getAdminSession() || !/^[0-9a-f-]{36}$/i.test(id)) return { success: false, error: "Unauthorized" }
  try {
    await sql`DELETE FROM public.exam_checkout_fields WHERE id = ${id}::uuid`
    revalidatePath("/admin/checkout-fields")
    return { success: true }
  } catch {
    return { success: false, error: "Unable to delete this field" }
  }
}
