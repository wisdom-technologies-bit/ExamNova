"use server"

import { revalidatePath } from "next/cache"
import { getAdminSession } from "@/lib/admin-auth"
import { sql } from "@/lib/db"

export async function getBundlePriceOptions() {
  if (!await getAdminSession()) return []
  return await sql`
    SELECT sc.id AS subcategory_id, sc.name AS subcategory_name,
           c.id AS category_id, c.name AS category_name, bp.price
    FROM public.exam_subcategories sc
    JOIN public.exam_categories c ON c.id = sc.category_id
    LEFT JOIN public.exam_subcategory_bundle_prices bp ON bp.subcategory_id = sc.id
    ORDER BY c.name, sc.name
  ` as Array<{ subcategory_id: number; subcategory_name: string; category_id: number; category_name: string; price: number | string | null }>
}

export async function saveBundlePrice(subcategoryId: number, priceInput: string) {
  if (!await getAdminSession()) return { success: false, error: "Your admin session has expired. Sign in and try again." }
  if (!Number.isSafeInteger(subcategoryId) || subcategoryId <= 0 || typeof priceInput !== "string" || !/^\d+(\.\d{1,2})?$/.test(priceInput)) {
    return { success: false, error: "Enter a valid subcategory and bundle price." }
  }
  const price = Number(priceInput)
  if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) return { success: false, error: "Bundle price must be between ₦0.01 and ₦1,000,000." }
  try {
    const [subcategory] = await sql`SELECT id FROM public.exam_subcategories WHERE id = ${subcategoryId} LIMIT 1`
    if (!subcategory) return { success: false, error: "That exam subcategory could not be found." }
    await sql`
      INSERT INTO public.exam_subcategory_bundle_prices (subcategory_id, price, updated_at)
      VALUES (${subcategoryId}, ${price}, CURRENT_TIMESTAMP)
      ON CONFLICT (subcategory_id) DO UPDATE SET price = EXCLUDED.price, updated_at = CURRENT_TIMESTAMP
    `
    revalidatePath("/admin/bundle-prices")
    revalidatePath(`/payment/bundle/${subcategoryId}`)
    return { success: true }
  } catch {
    return { success: false, error: "Unable to save the bundle price right now." }
  }
}
