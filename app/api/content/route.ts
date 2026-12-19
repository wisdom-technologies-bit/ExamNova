import { type NextRequest, NextResponse } from "next/server"
import { sql } from "@/lib/db"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const subjectIdInput = searchParams.get("subjectId")
  const pinInput = searchParams.get("pin")
  const subjectId = Number(subjectIdInput)
  const pin = typeof pinInput === "string" ? pinInput.trim().toUpperCase() : ""

  if (!Number.isSafeInteger(subjectId) || subjectId <= 0 || !/^[A-Z0-9]{6,12}$/.test(pin)) {
    return NextResponse.json({ error: "Enter a valid subject and PIN." }, { status: 400, headers: { "Cache-Control": "no-store" } })
  }

  try {
    const matchingPins = await sql`
      SELECT p.id, p.is_used,
             (p.starts_at <= CURRENT_TIMESTAMP) AS has_started,
             (p.expires_at > CURRENT_TIMESTAMP) AS has_time_left
      FROM public.pins p
      WHERE (p.pin_code = ${pin} OR p.bundle_pin_code = ${pin})
        AND p.subject_id = ${subjectId}
    ` as Array<{ id: number; is_used: boolean; has_started: boolean; has_time_left: boolean }>

    if (!matchingPins.length) {
      return NextResponse.json({ error: "This PIN is not valid for the selected subject." }, { status: 403, headers: { "Cache-Control": "no-store" } })
    }

    const activePin = matchingPins.find((record) => !record.is_used && record.has_started && record.has_time_left)
    if (!activePin) {
      const error = matchingPins.every((record) => record.is_used)
        ? "This PIN has already been used."
        : matchingPins.some((record) => !record.is_used && !record.has_started)
          ? "This PIN is not active yet. It activates on the exam date set by the administrator."
          : "This PIN has expired. Please purchase a new one."
      return NextResponse.json({ error }, { status: 403, headers: { "Cache-Control": "no-store" } })
    }

    const [subject] = await sql`
      SELECT s.id, s.title, s.content, s.image_url,
             sc.name AS subcategory_name, c.name AS category_name
      FROM public.subjects s
      JOIN public.exam_subcategories sc ON s.subcategory_id = sc.id
      JOIN public.exam_categories c ON sc.category_id = c.id
      WHERE s.id = ${subjectId}
      LIMIT 1
    `

    if (!subject) {
      return NextResponse.json({ error: "Subject not found." }, { status: 404, headers: { "Cache-Control": "no-store" } })
    }

    return NextResponse.json({ subject }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Unable to verify PIN access right now. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } })
  }
}
