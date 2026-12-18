import type React from "react"
import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { ToastProvider } from "@/components/toast-provider"
import Header from "@/components/header"
import Footer from "@/components/footer"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { HideV0Badge } from "@/components/HideV0Badge"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })
const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.examnova.name.ng"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ExamNova | WAEC, NECO & NABTEB Preparation",
    template: "%s | ExamNova",
  },
  description: "Prepare for WAEC, NECO, and NABTEB with subject-based revision resources, secure checkout, and PIN access you can schedule.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: "ExamNova",
    title: "ExamNova | WAEC, NECO & NABTEB Preparation",
    description: "Choose exam subjects, schedule access, and prepare with ExamNova.",
    images: [{ url: "/images/examnova-study-hero.png", width: 1200, height: 900, alt: "Student preparing for exams with ExamNova" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ExamNova | WAEC, NECO & NABTEB Preparation",
    description: "Choose exam subjects, schedule access, and prepare with ExamNova.",
    images: ["/images/examnova-study-hero.png"],
  },
  icons: { icon: "https://i.ibb.co/9PgYrBP/20250522-090102.png" },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  userScalable: true,
  themeColor: "#08784f",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background" suppressHydrationWarning>
      <body className={`${inter.variable} min-h-screen bg-background font-sans text-foreground antialiased`}>
        <HideV0Badge />
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <div className="flex min-h-screen flex-col bg-background">
            <Header />
            <main className="flex-1 bg-background">{children}</main>
            <Footer />
          </div>
          <ToastProvider />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  )
}
