import type { MetadataRoute } from "next"
import { sql } from "@/lib/db"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.examnova.name.ng").replace(/\/$/, "")
  const currentDate = new Date()
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: currentDate, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/posts`, lastModified: currentDate, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: currentDate, changeFrequency: "monthly", priority: 0.4 },
  ]

  try {
    const [categories, subcategories, subjects, posts] = await Promise.all([
      sql`SELECT slug, created_at FROM public.exam_categories ORDER BY created_at DESC` as unknown as Promise<Array<{ slug: string; created_at: Date | string }>>,
      sql`SELECT id, created_at FROM public.exam_subcategories ORDER BY created_at DESC` as unknown as Promise<Array<{ id: number; created_at: Date | string }>>,
      sql`SELECT id, updated_at, created_at FROM public.subjects ORDER BY updated_at DESC` as unknown as Promise<Array<{ id: number; updated_at: Date | string | null; created_at: Date | string }>>,
      sql`SELECT id, updated_at, created_at FROM public.posts ORDER BY updated_at DESC` as unknown as Promise<Array<{ id: number; updated_at: Date | string | null; created_at: Date | string }>>,
    ])

    return [
      ...staticRoutes,
      ...categories.map((category: { slug: string; created_at: Date | string }) => ({
        url: `${baseUrl}/exams/${encodeURIComponent(category.slug)}`,
        lastModified: new Date(category.created_at),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
      ...subcategories.map((subcategory) => ({
        url: `${baseUrl}/subcategory/${subcategory.id}`,
        lastModified: new Date(subcategory.created_at),
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
      ...subjects.map((subject) => ({
        url: `${baseUrl}/subjects/${subject.id}`,
        lastModified: new Date(subject.updated_at ?? subject.created_at),
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
      ...posts.map((post: { id: number; updated_at: Date | string | null; created_at: Date | string }) => ({
        url: `${baseUrl}/posts/${post.id}`,
        lastModified: new Date(post.updated_at ?? post.created_at),
        changeFrequency: "monthly" as const,
        priority: 0.5,
      })),
    ]
  } catch {
    return staticRoutes
  }
}
