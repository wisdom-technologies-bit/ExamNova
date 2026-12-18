"use server"

import { uploadImage as cloudinaryUpload, deleteImage as cloudinaryDelete } from "@/lib/cloudinary"
import { env } from "@/lib/env"
import { getAdminSession } from "@/lib/admin-auth"

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

function isValidImageHeader(bytes: Uint8Array, type: string) {
  if (type === "image/png") return bytes.length > 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === "image/webp") return bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  return false
}

export async function uploadImage(file: File): Promise<string | null> {
  if (!await getAdminSession() || !file || file.size <= 0 || file.size > MAX_IMAGE_BYTES || !ALLOWED_TYPES.has(file.type)) return null

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!isValidImageHeader(bytes, file.type)) return null

  const base64 = Buffer.from(bytes).toString("base64")
  return cloudinaryUpload(`data:${file.type};base64,${base64}`)
}

export async function deleteImage(url: string): Promise<boolean> {
  if (!await getAdminSession() || typeof url !== "string") return false
  try {
    const imageUrl = new URL(url)
    const expectedPathPrefix = `/${env.CLOUDINARY_CLOUD_NAME}/image/upload/`
    if (imageUrl.protocol !== "https:" || imageUrl.hostname !== "res.cloudinary.com" || !imageUrl.pathname.includes(expectedPathPrefix)) return false
    return await cloudinaryDelete(url)
  } catch {
    return false
  }
}
