"use server"

import { sql } from "@/lib/db"
import { getAdminSession } from "@/lib/admin-auth"

export async function getPayments() {
  if (!await getAdminSession()) return []

  try {
    return await sql`
      SELECT p.id, p.user_email, p.subject_id, p.amount, p.transaction_reference, p.status, p.created_at,
             s.title AS subject_title,
             pin.pin_code
      FROM public.payments p
      JOIN public.subjects s ON s.id = p.subject_id
      LEFT JOIN public.pins pin ON pin.id = p.pin_id
      ORDER BY p.created_at DESC
    `
  } catch {
    return []
  }
}
