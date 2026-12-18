import "server-only"

import { createHmac, timingSafeEqual } from "node:crypto"

const SQUAD_API_BASE = "https://api-d.squadco.com"

export type SquadTransaction = {
  transaction_ref?: string
  transaction_reference?: string
  transaction_status?: string
  transaction_amount?: number | string
  amount?: number | string
  currency?: string
  email?: string
  customer?: { email?: string; name?: string }
  meta?: Record<string, unknown>
  metadata?: Record<string, unknown>
}

function getSquadSecret() {
  return process.env.SQUADCO_SECRET_KEY || ""
}

export function verifySquadWebhookSignature(rawBody: string, signature: string | null) {
  const secret = getSquadSecret()
  if (!secret || !signature) return false

  const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex").toUpperCase()
  const received = signature.trim().toUpperCase()
  const expectedBuffer = Buffer.from(expected, "ascii")
  const receivedBuffer = Buffer.from(received, "ascii")

  return expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer)
}

export async function verifySquadPayment(transactionRef: string) {
  const secret = getSquadSecret()
  if (!secret || !transactionRef || transactionRef.length > 128) {
    return { success: false as const, error: "Payment verification is not configured" }
  }

  try {
    const response = await fetch(`${SQUAD_API_BASE}/transaction/verify/${encodeURIComponent(transactionRef)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    })

    if (!response.ok) return { success: false as const, error: "Payment verification failed" }

    const json = await response.json()
    const data = json?.data ?? json
    if (!data || typeof data !== "object") return { success: false as const, error: "Invalid provider response" }

    return { success: true as const, data: data as SquadTransaction }
  } catch {
    return { success: false as const, error: "Payment verification unavailable" }
  }
}
