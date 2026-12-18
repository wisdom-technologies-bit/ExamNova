import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json({
    publicKey: process.env.SQUADCO_PUBLIC_KEY || process.env.NEXT_PUBLIC_SQUADCO_PUBLIC_KEY || "",
  })
}
