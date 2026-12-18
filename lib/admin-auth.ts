import { createHash } from "node:crypto"
import { cookies } from "next/headers"
import { sql } from "@/lib/db"

const ADMIN_SESSION_COOKIE = "admin_session"

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export async function getAdminSession() {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value
  if (!token || token.length > 128) return null

  const [session] = await sql`
    SELECT admin_user_id
    FROM public.admin_sessions
    WHERE token_hash = ${hashToken(token)}
      AND expires_at > CURRENT_TIMESTAMP
      AND revoked_at IS NULL
    LIMIT 1
  `

  return session ?? null
}

export async function requireAdminSession() {
  const session = await getAdminSession()
  if (!session) throw new Error("Unauthorized")
  return session
}

export function hashAdminToken(token: string) {
  return hashToken(token)
}

export const adminSessionCookie = ADMIN_SESSION_COOKIE
