import { Suspense } from "react"
import Link from "next/link"
import Image from "next/image"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { getExamCategories } from "@/app/actions/exam-categories"
import { getFeaturedSubjects } from "@/app/actions/subjects"
import { getFeaturedPosts } from "@/app/actions/posts"
import { formatNaira } from "@/lib/utils"
import HomeHero from "@/components/home/home-hero"

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <HomeHero />

      {/* Exam Categories Section */}
      <section id="exam-categories" className="w-full scroll-mt-20 py-12 md:py-20">
        <div className="container px-4 md:px-6">
          <div className="flex flex-col items-center justify-center space-y-4 text-center">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl">Exam Categories</h2>
              <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                Choose from our comprehensive collection of exam categories.
              </p>
            </div>
          </div>
          <Suspense fallback={<ExamCategoriesSkeleton />}>
            <ExamCategories />
          </Suspense>
        </div>
      </section>

      {/* Featured Subjects Section */}
      <section className="w-full bg-muted/50 py-12 md:py-20">
        <div className="container px-4 md:px-6">
          <div className="flex flex-col items-center justify-center space-y-4 text-center">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl">Featured Subjects</h2>
              <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                Explore our most popular exam subjects.
              </p>
            </div>
          </div>
          <Suspense fallback={<FeaturedSubjectsSkeleton />}>
            <FeaturedSubjects />
          </Suspense>
        </div>
      </section>

      {/* Featured Updates Section */}
      <section className="w-full py-12 md:py-24 lg:py-32">
        <div className="container px-4 md:px-6">
          <div className="flex flex-col items-center justify-center space-y-4 text-center">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl">Featured Updates</h2>
              <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                Stay updated with the latest news and resources.
              </p>
            </div>
          </div>
          <Suspense fallback={<FeaturedPostsSkeleton />}>
            <FeaturedPosts />
          </Suspense>
        </div>
      </section>
    </div>
  )
}

async function ExamCategories() {
  const categories = await getExamCategories()

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
      {categories.map((category) => (
        <Link key={category.id} href={`/exams/${category.slug}`}>
          <Card className="h-full transition-all hover:shadow-md">
            <CardHeader>
              <CardTitle>{category.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Access {category.name} exam expo and prepare effectively.</p>
            </CardContent>
            <CardFooter>
              <span className="inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-primary">
                View Subjects
                <ArrowRight aria-hidden="true" />
              </span>
            </CardFooter>
          </Card>
        </Link>
      ))}
    </div>
  )
}

async function FeaturedSubjects() {
  const subjects = await getFeaturedSubjects()

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
      {subjects.map((subject) => (
        <Card key={subject.id} className="h-full transition-all hover:shadow-md">
          <CardHeader>
            <div className="flex justify-between items-start">
              <CardTitle>{subject.title}</CardTitle>
              {subject.is_featured && <Badge className="bg-green-600">Featured</Badge>}
            </div>
            <CardDescription>
              {subject.subcategory_name} - {subject.category_name}
            </CardDescription>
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

async function FeaturedPosts() {
  const posts = await getFeaturedPosts()

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
      {posts.map((post) => (
        <Card key={post.id} className="h-full transition-all hover:shadow-md">
          <CardHeader>
            <CardTitle>{post.title}</CardTitle>
          </CardHeader>
          <CardContent>
            {post.image_url && (
              <div className="mb-4">
                <Image
                  src={post.image_url || "/placeholder.svg?height=100&width=200"}
                  alt={post.title}
                  width={200}
                  height={100}
                  className="rounded-md object-cover w-full h-32"
                />
              </div>
            )}
            <p className="text-muted-foreground line-clamp-3">{post.content.replace(/<[^>]*>?/gm, "")}</p>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline" className="w-full"><Link href={`/posts/${post.id}`}>Read More</Link></Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}

function ExamCategoriesSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="h-full">
          <CardHeader>
            <Skeleton className="h-8 w-3/4" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-4 w-full mb-2" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
          <CardFooter>
            <Skeleton className="h-10 w-full" />
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}

function FeaturedSubjectsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Card key={i} className="h-full">
          <CardHeader>
            <div className="flex justify-between items-start">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-6 w-20" />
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

function FeaturedPostsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="h-full">
          <CardHeader>
            <Skeleton className="h-8 w-3/4" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-32 w-full mb-4" />
            <Skeleton className="h-4 w-full mb-2" />
            <Skeleton className="h-4 w-full mb-2" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
          <CardFooter>
            <Skeleton className="h-10 w-full" />
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}
