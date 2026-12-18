"use server"

import { createHash, randomBytes } from "node:crypto"
import { sql } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { sendEmail, generateContactReplyEmail } from "@/lib/email"
import { getAdminSession } from "@/lib/admin-auth"

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character)
}

export async function submitContactForm(fullName: string, email: string, message: string) {
  const name = typeof fullName === "string" ? fullName.trim() : ""
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : ""
  const content = typeof message === "string" ? message.trim() : ""

  if (name.length < 2 || name.length > 120 || normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || content.length < 5 || content.length > 5000) {
    return { success: false, error: "Please check the contact form fields" }
  }

  try {
    const [contactMessage] = await sql`
      INSERT INTO public.contact_messages (full_name, email, message)
      VALUES (${name}, ${normalizedEmail}, ${content})
      RETURNING id, full_name, email, message, created_at
    `

    const token = randomBytes(32).toString("base64url")
    const tokenHash = createHash("sha256").update(token).digest("hex")
    const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
    await sql`
      INSERT INTO public.contact_reply_access (contact_message_id, token_hash, expires_at)
      VALUES (${contactMessage.id}, ${tokenHash}, ${expiresAt.toISOString()})
    `

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.examnova.name.ng"
    const replyUrl = `${appUrl}/contact/reply/${contactMessage.id}?token=${encodeURIComponent(token)}`
    const safeName = escapeHtml(name)
    const safeEmail = escapeHtml(normalizedEmail)
    const safeMessage = escapeHtml(content).replace(/\r?\n/g, "<br>")

    const emailResult = await sendEmail({
      to: "wisdommeremeze@gmail.com",
      subject: "New Contact Form Submission",
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>New Contact Form Submission</h2>
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          <p><strong>Message:</strong></p>
          <p>${safeMessage}</p>
          <p><a href="${escapeHtml(replyUrl)}">View in Admin Dashboard</a></p>
        </div>
      `,
    })

    revalidatePath("/contact")
    return { success: true, contactMessage, emailSent: emailResult.success }
  } catch {
    return { success: false, error: "Failed to submit contact form" }
  }
}

export async function getContactMessages() {
  if (!await getAdminSession()) return []
  try {
    return await sql`
      SELECT id, full_name, email, message, is_replied, created_at
      FROM public.contact_messages
      ORDER BY created_at DESC
    `
  } catch {
    return []
  }
}

export async function getContactMessageById(id: number) {
  if (!await getAdminSession() || !Number.isSafeInteger(id) || id <= 0) return null
  try {
    const [message] = await sql`
      SELECT id, full_name, email, message, is_replied, created_at
      FROM public.contact_messages
      WHERE id = ${id}
    `
    return message
  } catch {
    return null
  }
}

export async function replyToContactMessage(contactMessageId: number, subject: string, message: string) {
  if (!await getAdminSession()) return { success: false, error: "Unauthorized" }
  const safeSubject = typeof subject === "string" ? subject.trim() : ""
  const safeMessage = typeof message === "string" ? message.trim() : ""
  if (!Number.isSafeInteger(contactMessageId) || contactMessageId <= 0 ||
      safeSubject.length < 1 || safeSubject.length > 200 || safeMessage.length < 1 || safeMessage.length > 5000) {
    return { success: false, error: "Invalid reply" }
  }

  try {
    const [contactMessage] = await sql`
      SELECT id, full_name, email, message
      FROM public.contact_messages
      WHERE id = ${contactMessageId}
    `
    if (!contactMessage) return { success: false, error: "Contact message not found" }

    const [reply] = await sql`
      INSERT INTO public.admin_replies (contact_message_id, subject, message)
      VALUES (${contactMessageId}, ${safeSubject}, ${safeMessage})
      RETURNING id, contact_message_id, subject, message, created_at
    `
    await sql`
      UPDATE public.contact_messages SET is_replied = true WHERE id = ${contactMessageId}
    `

    const emailResult = await sendEmail({
      to: contactMessage.email,
      subject: safeSubject,
      templateId: 4,
      params: {
        name: contactMessage.full_name,
        subject: safeSubject,
        replyMessage: safeMessage.replace(/\r?\n/g, "<br>"),
        originalMessage: String(contactMessage.message).replace(/\r?\n/g, "<br>"),
        year: String(new Date().getFullYear()),
      },
      htmlContent: generateContactReplyEmail(contactMessage.full_name, contactMessage.message, safeSubject, safeMessage),
    })

    revalidatePath("/admin/contact")
    return emailResult.success ? { success: true, reply } : { success: false, error: "Reply saved, but email delivery failed" }
  } catch {
    return { success: false, error: "Failed to send reply" }
  }
}

export async function getRepliesByContactMessageId(contactMessageId: number) {
  if (!await getAdminSession() || !Number.isSafeInteger(contactMessageId) || contactMessageId <= 0) return []
  try {
    return await sql`
      SELECT id, contact_message_id, subject, message, created_at
      FROM public.admin_replies
      WHERE contact_message_id = ${contactMessageId}
      ORDER BY created_at DESC
    `
  } catch {
    return []
  }
}
