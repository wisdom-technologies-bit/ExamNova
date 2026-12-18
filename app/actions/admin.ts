"use server"

import { createHash, randomBytes } from "node:crypto"
import * as bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { sql } from "@/lib/db"
import { adminSessionCookie, getAdminSession, hashAdminToken } from "@/lib/admin-auth"

const SESSION_LIFETIME_SECONDS = 60 * 60 * 8
const MAX_FAILED_ATTEMPTS = 5

export async function loginAdmin(email: string, password: string) {
  try {
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : ""
    if (!normalizedEmail || normalizedEmail.length > 254 || typeof password !== "string" || password.length > 256) {
      return { success: false, error: "Invalid credentials" }
    }

    const emailHash = createHash("sha256").update(normalizedEmail).digest("hex")
    const [attempts] = await sql`
      SELECT failed_attempts, locked_until
      FROM public.admin_login_attempts
      WHERE email_hash = ${emailHash}
    `

    if (attempts?.locked_until && new Date(attempts.locked_until).getTime() > Date.now()) {
      return { success: false, error: "Invalid credentials" }
    }

    const [admin] = await sql`
      SELECT id, password_hash
      FROM public.admin_users
      WHERE lower(email) = ${normalizedEmail}
      LIMIT 1
    `

    const passwordMatches = admin
      ? await bcrypt.compare(password, admin.password_hash)
      : false

    if (!admin || !passwordMatches) {
      await sql`
        INSERT INTO public.admin_login_attempts (email_hash, failed_attempts, window_started_at)
        VALUES (${emailHash}, 1, CURRENT_TIMESTAMP)
        ON CONFLICT (email_hash) DO UPDATE SET
          failed_attempts = CASE
            WHEN public.admin_login_attempts.window_started_at < CURRENT_TIMESTAMP - INTERVAL '15 minutes' THEN 1
            ELSE public.admin_login_attempts.failed_attempts + 1
          END,
          window_started_at = CASE
            WHEN public.admin_login_attempts.window_started_at < CURRENT_TIMESTAMP - INTERVAL '15 minutes' THEN CURRENT_TIMESTAMP
            ELSE public.admin_login_attempts.window_started_at
          END,
          locked_until = CASE
            WHEN (CASE
              WHEN public.admin_login_attempts.window_started_at < CURRENT_TIMESTAMP - INTERVAL '15 minutes' THEN 1
              ELSE public.admin_login_attempts.failed_attempts + 1
            END) >= ${MAX_FAILED_ATTEMPTS}
            THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes'
            ELSE NULL
          END
      `
      return { success: false, error: "Invalid credentials" }
    }

    await sql`DELETE FROM public.admin_login_attempts WHERE email_hash = ${emailHash}`

    const token = randomBytes(32).toString("base64url")
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_SECONDS * 1000)

    await sql`
      INSERT INTO public.admin_sessions (admin_user_id, token_hash, expires_at)
      VALUES (${admin.id}, ${hashAdminToken(token)}, ${expiresAt.toISOString()})
    `

    ;(await cookies()).set(adminSessionCookie, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "development" ? "none" : "lax",
      maxAge: SESSION_LIFETIME_SECONDS,
      path: "/",
    })

    return { success: true }
  } catch {
    return { success: false, error: "Unable to sign in right now" }
  }
}

export async function logoutAdmin() {
  const cookieStore = await cookies()
  const token = cookieStore.get(adminSessionCookie)?.value

  if (token) {
    await sql`
      UPDATE public.admin_sessions
      SET revoked_at = CURRENT_TIMESTAMP
      WHERE token_hash = ${hashAdminToken(token)} AND revoked_at IS NULL
    `
  }

  cookieStore.delete(adminSessionCookie)
  redirect("/admin-access")
}

export async function checkAdminSession() {
  return Boolean(await getAdminSession())
}

export async function changeAdminPassword(currentPassword: string, newPassword: string) {
  const session = await getAdminSession()
  if (!session) return { success: false, error: "Unauthorized" }
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 12 || newPassword.length > 128) {
    return { success: false, error: "Use a new password between 12 and 128 characters" }
  }

  try {
    const [admin] = await sql`
      SELECT id, password_hash FROM public.admin_users WHERE id = ${session.admin_user_id} LIMIT 1
    `
    if (!admin || !await bcrypt.compare(currentPassword, admin.password_hash)) {
      return { success: false, error: "Current password is incorrect" }
    }

    const passwordHash = await bcrypt.hash(newPassword, 12)
    await sql`UPDATE public.admin_users SET password_hash = ${passwordHash} WHERE id = ${admin.id}`
    await sql`
      UPDATE public.admin_sessions SET revoked_at = CURRENT_TIMESTAMP
      WHERE admin_user_id = ${admin.id} AND revoked_at IS NULL
    `

    const token = randomBytes(32).toString("base64url")
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_SECONDS * 1000)
    await sql`
      INSERT INTO public.admin_sessions (admin_user_id, token_hash, expires_at)
      VALUES (${admin.id}, ${hashAdminToken(token)}, ${expiresAt.toISOString()})
    `
    ;(await cookies()).set(adminSessionCookie, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "development" ? "none" : "lax",
      maxAge: SESSION_LIFETIME_SECONDS,
      path: "/",
    })
    return { success: true }
  } catch {
    return { success: false, error: "Unable to update password right now" }
  }
}
