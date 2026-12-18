"use server"

import { createHash } from "node:crypto"
import { sql } from "@/lib/db"
import { getAdminSession } from "@/lib/admin-auth"

type ContactMessageRow = {
  id: number
  full_name: string
  email: string
  message: string
  is_replied: boolean
  created_at: Date | string
}

type ConversationReply = {
  id: number
  contact_message_id: number
  sender_type: "admin" | "user"
  sender_email: string
  sender_name: string | null
  message: string
  is_read: boolean
  created_at: Date | string
}

async function hasReplyAccess(contactMessageId: number, token: string) {
  if (!Number.isSafeInteger(contactMessageId) || contactMessageId <= 0 || typeof token !== "string" || token.length > 128) return false
  const tokenHash = createHash("sha256").update(token).digest("hex")
  const [access] = await sql`
    SELECT contact_message_id
    FROM public.contact_reply_access
    WHERE contact_message_id = ${contactMessageId}
      AND token_hash = ${tokenHash}
      AND expires_at > CURRENT_TIMESTAMP
      AND revoked_at IS NULL
    LIMIT 1
  `
  return Boolean(access)
}

export async function getRepliesByContactMessageId(contactMessageId: number, token?: string): Promise<ConversationReply[]> {
  if (!await getAdminSession() && !(token && await hasReplyAccess(contactMessageId, token))) return []
  try {
    return await sql`
      SELECT id, contact_message_id, sender_type, sender_email, sender_name, message, is_read, created_at
      FROM public.contact_message_replies
      WHERE contact_message_id = ${contactMessageId}
      ORDER BY created_at ASC
    ` as ConversationReply[]
  } catch {
    return []
  }
}

export async function getContactMessageWithReplies(
  contactMessageId: number,
  token: string,
): Promise<(ContactMessageRow & { replies: ConversationReply[] }) | null> {
  if (!await hasReplyAccess(contactMessageId, token)) return null
  try {
    const [message] = await sql`
      SELECT id, full_name, email, message, is_replied, created_at
      FROM public.contact_messages
      WHERE id = ${contactMessageId}
      LIMIT 1
    ` as ContactMessageRow[]
    if (!message) return null

    const replies = await getRepliesByContactMessageId(contactMessageId, token)
    return { ...message, replies }
  } catch {
    return null
  }
}

export async function addContactReply(contactMessageId: number, token: string, message: string) {
  if (!await hasReplyAccess(contactMessageId, token)) {
    return { success: false, error: "This conversation link is invalid or has expired" }
  }

  const content = typeof message === "string" ? message.trim() : ""
  if (content.length < 1 || content.length > 5000) {
    return { success: false, error: "Reply must be between 1 and 5000 characters" }
  }

  try {
    const [contact] = await sql`
      SELECT full_name, email
      FROM public.contact_messages
      WHERE id = ${contactMessageId}
      LIMIT 1
    ` as Array<{ full_name: string; email: string }>
    if (!contact) return { success: false, error: "Conversation not found" }

    const [reply] = await sql`
      INSERT INTO public.contact_message_replies
        (contact_message_id, sender_type, sender_email, sender_name, message, created_at)
      VALUES
        (${contactMessageId}, 'user', ${contact.email}, ${contact.full_name}, ${content}, CURRENT_TIMESTAMP)
      RETURNING id, contact_message_id, sender_type, sender_email, sender_name, message, is_read, created_at
    ` as ConversationReply[]
    return { success: true, reply }
  } catch {
    return { success: false, error: "Failed to send reply" }
  }
}

export async function markReplyAsRead(replyId: number) {
  if (!await getAdminSession() || !Number.isSafeInteger(replyId) || replyId <= 0) {
    return { success: false, error: "Unauthorized" }
  }
  try {
    await sql`
      UPDATE public.contact_message_replies
      SET is_read = true
      WHERE id = ${replyId}
    `
    return { success: true }
  } catch {
    return { success: false, error: "Unable to update reply" }
  }
}
