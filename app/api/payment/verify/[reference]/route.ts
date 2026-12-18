import { NextRequest, NextResponse } from "next/server"
import { fulfillVerifiedSquadPayment } from "@/lib/payment-fulfillment"
import { verifySquadPayment } from "@/lib/payment"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params
  if (!reference || reference.length > 128) {
    return NextResponse.json({ success: false, error: "Invalid reference" }, { status: 400 })
  }

  const verified = await verifySquadPayment(reference)
  if (!verified.success) {
    return NextResponse.json({ success: false, error: "Payment could not be verified" }, { status: 400 })
  }

  const result = await fulfillVerifiedSquadPayment(reference, verified.data)
  if (!result.success) {
    return NextResponse.json({ success: false, error: result.error }, { status: 409 })
  }

  return NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
  )
}
