import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json(
    { success: false, error: "This payment endpoint has been retired" },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  )
}
