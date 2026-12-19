"use server"

import { sql } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { generatePIN, getExpirationDate } from "@/lib/db"
import { logger } from "@/lib/logger"
import { getAdminSession } from "@/lib/admin-auth"

export async function getFeaturedSubjects(limit = 6) {
  try {
    const subjects = await sql`
      SELECT s.id, s.title, s.price, s.is_featured, s.image_url, s.created_at,
             sc.name as subcategory_name, c.name as category_name
      FROM subjects s
      JOIN exam_subcategories sc ON s.subcategory_id = sc.id
      JOIN exam_categories c ON sc.category_id = c.id
      WHERE s.is_featured = true
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `
    return subjects
  } catch (error) {
    console.error("Failed to fetch featured subjects:", error)
    return []
  }
}

export async function getSubjectsBySubcategory(subcategoryId: number) {
  try {
    const subjects = await sql`
      SELECT s.id, s.title, s.price, s.exam_date, s.uses_exam_activation, s.is_featured, s.image_url, s.created_at,
             sc.name as subcategory_name, c.name as category_name
      FROM subjects s
      JOIN exam_subcategories sc ON s.subcategory_id = sc.id
      JOIN exam_categories c ON sc.category_id = c.id
      WHERE s.subcategory_id = ${subcategoryId}
      ORDER BY s.created_at DESC
    `
    return subjects
  } catch (error) {
    console.error(`Failed to fetch subjects for subcategory ${subcategoryId}:`, error)
    return []
  }
}

export async function getSubjectsByCategory(categoryId: number, limit = 15) {
  try {
    const subjects = await sql`
      SELECT s.id, s.title, s.price, s.is_featured, s.image_url, s.created_at,
             sc.name as subcategory_name, c.name as category_name
      FROM subjects s
      JOIN exam_subcategories sc ON s.subcategory_id = sc.id
      JOIN exam_categories c ON sc.category_id = c.id
      WHERE c.id = ${categoryId}
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `
    return subjects
  } catch (error) {
    console.error(`Failed to fetch subjects for category ${categoryId}:`, error)
    return []
  }
}

export async function getSubjectById(id: number) {
  try {
    logger.info(`[SUBJECT] Fetching subject with ID: ${id}`)
    
    const [subject] = await sql`
      SELECT s.id, s.title, s.price, s.content, s.exam_date, s.uses_exam_activation, s.is_featured, s.image_url, s.created_at,
             sc.category_id, sc.name as subcategory_name, c.name as category_name, c.slug as category_slug
      FROM subjects s
      JOIN exam_subcategories sc ON s.subcategory_id = sc.id
      JOIN exam_categories c ON sc.category_id = c.id
      WHERE s.id = ${id}
    `
    
    if (subject) {
      logger.info(`[SUBJECT] Subject found: ${subject.title}`)
    } else {
      logger.error(`[SUBJECT] Subject with ID ${id} not found in database`)
    }
    
    return subject
  } catch (error) {
    logger.error(`[SUBJECT] Failed to fetch subject with id ${id}:`, error instanceof Error ? error.message : String(error))
    return null
  }
}

export async function createSubject(
  title: string,
  price: number,
  content: string,
  subcategoryId: number,
  isFeatured: boolean,
  imageUrl?: string,
  examDate?: string,
) {
  try {
    if (!await getAdminSession()) return { success: false, error: "Unauthorized" }
    if (examDate) {
      const parsedExamDate = typeof examDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(examDate)
        ? new Date(`${examDate}T00:00:00.000Z`)
        : null
      if (!parsedExamDate || Number.isNaN(parsedExamDate.getTime()) || parsedExamDate.toISOString().slice(0, 10) !== examDate) {
        return { success: false, error: "Enter a valid exam date" }
      }
    }
    const [subject] = await sql`
      INSERT INTO subjects (title, price, content, subcategory_id, is_featured, image_url, exam_date, uses_exam_activation)
      VALUES (${title}, ${price}, ${content}, ${subcategoryId}, ${isFeatured}, ${imageUrl}, ${examDate || null}::date, TRUE)
      RETURNING id, title, price, content, subcategory_id, is_featured, image_url, exam_date, created_at
    `

    revalidatePath("/admin/subjects")
    revalidatePath("/")

    return { success: true, subject }
  } catch (error) {
    console.error("Failed to create subject:", error)
    return { success: false, error: "Failed to create subject" }
  }
}

export async function updateSubject(
  id: number,
  title: string,
  price: number,
  content: string,
  subcategoryId: number,
  isFeatured: boolean,
  imageUrl?: string,
) {
  try {
    if (!await getAdminSession()) return { success: false, error: "Unauthorized" }
    const [subject] = await sql`
      UPDATE subjects
      SET title = ${title},
          price = ${price},
          content = ${content},
          subcategory_id = ${subcategoryId},
          is_featured = ${isFeatured},
          image_url = ${imageUrl},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING id, title, price, content, subcategory_id, is_featured, image_url, created_at, updated_at
    `

    revalidatePath("/admin/subjects")
    revalidatePath(`/subjects/${id}`)
    revalidatePath("/")

    return { success: true, subject }
  } catch (error) {
    console.error(`Failed to update subject with id ${id}:`, error)
    return { success: false, error: "Failed to update subject" }
  }
}

export async function deleteSubject(id: number): Promise<void> {
  try {
    if (!await getAdminSession()) return
    await sql`
      DELETE FROM subjects
      WHERE id = ${id}
    `

    revalidatePath("/admin/subjects")
    revalidatePath("/")
  } catch (error) {
    console.error(`Failed to delete subject with id ${id}:`, error)
  }
}

export async function createPinForSubject(subjectId: number, userEmail: string) {
  try {
    if (!await getAdminSession()) return { success: false, error: "Unauthorized" }
    const pin = generatePIN()
    const expiresAt = getExpirationDate()

    const [pinRecord] = await sql`
      INSERT INTO pins (pin_code, subject_id, user_email, expires_at)
      VALUES (${pin}, ${subjectId}, ${userEmail}, ${expiresAt})
      RETURNING id, pin_code, subject_id, user_email, expires_at, created_at
    `

    return { success: true, pin: pinRecord }
  } catch (error) {
    console.error("Failed to create PIN:", error)
    return { success: false, error: "Failed to create PIN" }
  }
}

type PinValidationResult =
  | { success: true; bundle: true; subjects: Array<{ subject_id: number; subject_title: string; starts_at: Date | string; expires_at: Date | string }> }
  | { success: true; bundle: false; pin: { subject_id: number; subject_title: string } }
  | { success: false; error: string }

export async function validatePin(pinCode: string): Promise<PinValidationResult> {
  const code = typeof pinCode === "string" ? pinCode.trim().toUpperCase() : ""
  if (!/^[A-Z0-9]{6,12}$/.test(code)) {
    return { success: false, error: "Enter a valid PIN using the letters and numbers shown in your receipt." }
  }

  try {
    const rows = await sql`
      SELECT p.id, p.pin_code, p.bundle_pin_code, p.subject_id, p.is_used, p.starts_at, p.expires_at,
             (p.starts_at <= CURRENT_TIMESTAMP) AS has_started,
             (p.expires_at > CURRENT_TIMESTAMP) AS has_time_left,
             s.title AS subject_title
      FROM public.pins p
      JOIN public.subjects s ON p.subject_id = s.id
      WHERE p.pin_code = ${code} OR p.bundle_pin_code = ${code}
      ORDER BY s.title ASC
    ` as Array<{ id: number; pin_code: string; bundle_pin_code: string | null; subject_id: number; is_used: boolean; starts_at: Date | string; expires_at: Date | string; has_started: boolean; has_time_left: boolean; subject_title: string }>

    if (!rows.length) return { success: false, error: "PIN not found. Check the code and try again." }

    const available = rows.filter((row) => !row.is_used && row.has_started && row.has_time_left)
    const isBundlePin = rows.some((row) => row.bundle_pin_code === code)

    if (isBundlePin) {
      if (!available.length) {
        if (rows.every((row) => row.is_used)) return { success: false, error: "This bundle PIN has already been used." }
        if (rows.some((row) => !row.is_used && !row.has_started)) return { success: false, error: "No subjects in this bundle are active yet. Try again on the activation date shown at checkout." }
        return { success: false, error: "All subjects for this bundle PIN have expired." }
      }
      return {
        success: true,
        bundle: true,
        subjects: available.map(({ subject_id, subject_title, starts_at, expires_at }) => ({ subject_id, subject_title, starts_at, expires_at })),
      }
    }

    const pin = available.find((row) => row.pin_code === code)
    if (!pin) {
      const matching = rows.find((row) => row.pin_code === code)!
      if (matching.is_used) return { success: false, error: "This PIN has already been used." }
      if (!matching.has_started) return { success: false, error: "This PIN is not active yet. It activates on the exam date set by the administrator." }
      return { success: false, error: "This PIN has expired. Please purchase a new one." }
    }
    return { success: true, bundle: false, pin: { subject_id: pin.subject_id, subject_title: pin.subject_title } }
  } catch {
    return { success: false, error: "We could not validate the PIN right now. Please try again." }
  }
}
