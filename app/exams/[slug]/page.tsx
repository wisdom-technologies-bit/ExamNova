import { Suspense } from "react"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { getExamCategoryBySlug, getSubcategoriesByCategory } from "@/app/actions/exam-categories"
import { getSubjectsBySubcategory } from "@/app/actions/subjects"
import { formatNaira } from "@/lib/utils"
import { notFound } from "next/navigation"
import type { Metadata } from "next"

// Render on-demand instead of at build time
export const revalidate = 0

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const category = await getExamCategoryBySlug(slug)
  if (!category) return { title: "Exam category not found" }

  const title = `${category.name} exam subjects and bundles`
  const description = `Browse ${category.name} subjects, compare access options, and choose an activation date with ExamNova.`
  return {
    title,
    description,
    alternates: { canonical: `/exams/${encodeURIComponent(category.slug)}` },
    openGraph: { type: "website", title, description, url: `/exams/${encodeURIComponent(category.slug)}` },
  }
}

export default async function ExamCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const category = await getExamCategoryBySlug(slug)

  if (!category) {
    notFound()
  }

  return (
    <div className="container py-10">
      <div className="mb-8">
        <Link href="/" className="flex items-center text-green-600 hover:text-green-700 mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Home
        </Link>
        <h1 className="text-3xl font-bold">{category.name} Exams</h1>
        <p className="text-muted-foreground mt-2">Browse {category.name} exam subjects and subcategories</p>
        <div className="mt-5 flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Need every subject?</p>
            <p className="text-sm text-muted-foreground">Purchase all listed subjects together and receive one PIN per subject.</p>
          </div>
          <Button asChild className="w-full sm:w-auto"><Link href={`/payment/bundle/${category.id}`}>Get the all-subjects bundle</Link></Button>
        </div>
      </div>

      <Suspense fallback={<SubcategoriesWithSubjectsSkeleton />}>
        <SubcategoriesWithSubjects categoryId={category.id} />
      </Suspense>
    </div>
  )
}

async function SubcategoriesWithSubjects({ categoryId }: { categoryId: number }) {
  const subcategories = await getSubcategoriesByCategory(categoryId)

  if (subcategories.length === 0) {
    return (
      <div className="text-center py-10">
        <p className="text-muted-foreground">No subcategories found</p>
      </div>
    )
  }

  return (
    <div className="space-y-12">
      {subcategories.map((subcategory) => (
        <div key={subcategory.id} className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">{subcategory.name}</h2>
            <Button asChild variant="outline"><Link href={`/subcategory/${subcategory.id}`}>View All</Link></Button>
          </div>

          <Suspense fallback={<SubjectsSkeleton />}>
            <SubjectsBySubcategory subcategoryId={subcategory.id} />
          </Suspense>
        </div>
      ))}
    </div>
  )
}

async function SubjectsBySubcategory({ subcategoryId }: { subcategoryId: number }) {
  const subjects = await getSubjectsBySubcategory(subcategoryId)

  if (subjects.length === 0) {
    return (
      <div className="text-center py-6">
        <p className="text-muted-foreground">No subjects found in this subcategory</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {subjects.map((subject) => (
        <Card key={subject.id} className="h-full transition-all hover:shadow-md">
          <CardHeader>
            <div className="flex justify-between items-start">
              <CardTitle>{subject.title}</CardTitle>
              {subject.is_featured && <Badge className="bg-green-600">Featured</Badge>}
            </div>
            <CardDescription>{subject.subcategory_name}</CardDescription>
          </CardHeader>
          <CardContent>
            {subject.image_url && (
              <div className="mb-4">
                <Image
                  src={subject.image_url || "/placeholder.svg?height=100&width=200"}
                  alt={subject.title}
                  width={200}
                  height={100}
                  className="rounded-md object-cover w-full h-32"
                />
              </div>
            )}
            <p className="font-bold text-lg text-green-600">{formatNaira(Number(subject.price))}</p>
          </CardContent>
          <CardFooter>
            <Button asChild className="w-full"><Link href={`/subjects/${subject.id}`}>Access with PIN</Link></Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}

function SubcategoriesWithSubjectsSkeleton() {
  return (
    <div className="space-y-12">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-10 w-24" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((j) => (
              <Card key={j} className="h-full">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="h-4 w-1/2 mt-2" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-32 w-full mb-4" />
                  <Skeleton className="h-6 w-24" />
                </CardContent>
                <CardFooter>
                  <Skeleton className="h-10 w-full" />
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function SubjectsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="h-full">
          <CardHeader>
            <div className="flex justify-between items-start">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-5 w-20" />
            </div>
            <Skeleton className="h-4 w-1/2 mt-2" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-32 w-full mb-4" />
            <Skeleton className="h-6 w-24" />
          </CardContent>
          <CardFooter>
            <Skeleton className="h-10 w-full" />
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}
