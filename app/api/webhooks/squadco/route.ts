import { NextRequest, NextResponse } from "next/server"
import { fulfillVerifiedSquadPayment } from "@/lib/payment-fulfillment"
import { verifySquadPayment, verifySquadWebhookSignature } from "@/lib/payment"

export async function POST(request: NextRequest) {
  const rawBody = await request.text()
  const signature = request.headers.get("x-squad-encrypted-body")

  if (!verifySquadWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ success: false }, { status: 401 })
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ success: false }, { status: 400 })
  }

  const reference = typeof payload.transaction_ref === "string" ? payload.transaction_ref : ""
  if (!reference || reference.length > 128) {
    return NextResponse.json({ success: false }, { status: 400 })
  }

  if (typeof payload.transaction_status === "string" && payload.transaction_status.toLowerCase() !== "success") {
    return NextResponse.json({ success: true, ignored: true })
  }

  const verified = await verifySquadPayment(reference)
  if (!verified.success) {
    return NextResponse.json({ success: false }, { status: 502 })
  }

  const result = await fulfillVerifiedSquadPayment(reference, verified.data)
  if (!result.success) {
    return NextResponse.json({ success: false }, { status: 409 })
  }

  return NextResponse.json({ success: true })
}
