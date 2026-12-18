import { v2 as cloudinary } from "cloudinary"
import { NextRequest, NextResponse } from "next/server"
import { getAdminSession } from "@/lib/admin-auth"

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

function isValidImageHeader(bytes: Uint8Array, type: string) {
  if (type === "image/png") return bytes.length > 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === "image/webp") return bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  return false
}

export async function POST(request: NextRequest) {
  if (!await getAdminSession()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File) || file.size <= 0 || file.size > MAX_IMAGE_BYTES || !ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Upload a JPEG, PNG, or WebP image under 5 MB" }, { status: 400 })
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isValidImageHeader(bytes, file.type)) {
      return NextResponse.json({ error: "The uploaded file is not a supported image" }, { status: 400 })
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    })

    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ folder: "examnova", resource_type: "image" }, (error, uploaded) => {
        if (error || !uploaded) reject(error || new Error("Upload failed"))
        else resolve(uploaded)
      })
      stream.end(Buffer.from(bytes))
    })

    return NextResponse.json({ url: result.secure_url }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Upload failed" }, { status: 500 })
  }
}
