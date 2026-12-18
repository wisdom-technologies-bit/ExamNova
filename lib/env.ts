// Environment variables with validation and fallbacks
export const env = {
  // Brevo API key for sending emails
  BREVO_API_KEY: process.env.BREVO_API_KEY || "",

  // Squad payment integration
  SQUADCO_SECRET_KEY: process.env.SQUADCO_SECRET_KEY || "",
  SQUADCO_PUBLIC_KEY: process.env.SQUADCO_PUBLIC_KEY || process.env.NEXT_PUBLIC_SQUADCO_PUBLIC_KEY || "",

  // Cloudinary configuration
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "",
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || "",
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || "",

  // Application URL
  APP_URL: process.env.NEXT_PUBLIC_APP_URL || "https://www.examnova.name.ng",
}

// Log environment variables status (without revealing sensitive values)
console.log("[ENV] Environment variables status:")
console.log(`[ENV] BREVO_API_KEY: ${env.BREVO_API_KEY ? "Set" : "Not set"}`)
console.log(`[ENV] SQUADCO_SECRET_KEY: ${env.SQUADCO_SECRET_KEY ? "Set" : "Not set"}`)
console.log(`[ENV] CLOUDINARY_CLOUD_NAME: ${env.CLOUDINARY_CLOUD_NAME ? "Set" : "Not set"}`)
console.log(`[ENV] CLOUDINARY_API_KEY: ${env.CLOUDINARY_API_KEY ? "Set" : "Not set"}`)
console.log(`[ENV] CLOUDINARY_API_SECRET: ${env.CLOUDINARY_API_SECRET ? "Set" : "Not set"}`)
console.log(`[ENV] APP_URL: ${env.APP_URL}`)
