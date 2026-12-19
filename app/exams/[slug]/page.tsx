import { Suspense } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getExamCategoryBySlug, getSubcategoriesByCategory } from "@/app/actions/exam-categories"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export const revalidate = 0

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const category = await getExamCategoryBySlug(slug)
  if (!category) return { title: "Exam category not found" }
  const title = `${category.name} exam subcategories`
  const description = `Choose a ${category.name} exam subcategory to browse available subjects.`
  return { title, description, alternates: { canonical: `/exams/${encodeURIComponent(category.slug)}` } }
}

export default async function ExamCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const category = await getExamCategoryBySlug(slug)
  if (!category) notFound()

  return (
    <main className="container flex flex-col gap-8 py-10">
      <header className="flex flex-col gap-4">
        <Link href="/" className="flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" /> Back to Home
        </Link>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-primary">Exam catalogue</p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight">{category.name} subcategories</h1>
          <p className="max-w-2xl text-muted-foreground">Choose a subcategory to see its available subjects, access details, and bundle options.</p>
        </div>
      </header>
      <Suspense fallback={<SubcategorySkeleton />}>
        <SubcategoryList categoryId={category.id} />
      </Suspense>
    </main>
  )
}

async function SubcategoryList({ categoryId }: { categoryId: number }) {
  const subcategories = await getSubcategoriesByCategory(categoryId)
  if (!subcategories.length) return <p className="rounded-lg border p-6 text-sm text-muted-foreground">No subcategories are available yet.</p>
  return (
    <section aria-label="Exam subcategories" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {subcategories.map((subcategory) => (
        <Link key={subcategory.id} href={`/subcategory/${subcategory.id}`} className="group rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <Card className="h-full transition-colors group-hover:bg-muted/50 group-focus-visible:bg-muted/50">
            <CardContent className="flex min-h-28 items-center justify-between gap-4 p-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-semibold">{subcategory.name}</h2>
                <p className="text-sm text-muted-foreground">Browse subjects</p>
              </div>
              <ArrowRight aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
            </CardContent>
          </Card>
        </Link>
      ))}
    </section>
  )
}

function SubcategorySkeleton() {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((key) => <Skeleton key={key} className="h-28 rounded-lg" />)}</div>
}
