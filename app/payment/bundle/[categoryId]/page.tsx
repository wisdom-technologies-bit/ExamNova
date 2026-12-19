import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getExamBundle, getPublicCheckoutFields } from "@/lib/checkout"
import { formatNaira } from "@/lib/utils"
import PaymentForm from "../../[id]/payment-form"

export const revalidate = 0
export const metadata = { robots: { index: false, follow: false } }

export default async function ExamBundleCheckoutPage({ params }: { params: Promise<{ categoryId: string }> }) {
  const { categoryId: rawCategoryId } = await params
  const categoryId = Number.parseInt(rawCategoryId, 10)
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) notFound()

  const bundle = await getExamBundle(categoryId)
  if (!bundle) notFound()
  const fields = await getPublicCheckoutFields()

  return (
    <div className="container mx-auto max-w-5xl py-10">
      <Link href={`/exams/${bundle.category.slug}`} className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden="true" size={16} /> Back to {bundle.category.name}
      </Link>
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Exam bundle</p>
        <h1 className="mt-2 text-3xl font-bold">All {bundle.category.name} subjects</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">One verified checkout gives you a separate access PIN for every subject listed below. Each PIN is valid for 24 hours from your selected activation date.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Included subjects</CardTitle>
            <CardDescription>{bundle.subjects.length} subjects · total is calculated from current subject prices</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {bundle.subjects.map((subject: { id: number; title: string; price: number | string }) => (
              <div key={subject.id} className="flex items-center justify-between gap-4 border-b pb-3 last:border-0">
                <span className="font-medium">{subject.title}</span>
                <span className="whitespace-nowrap text-sm text-muted-foreground">{formatNaira(Number(subject.price))}</span>
              </div>
            ))}
            <div className="flex justify-between gap-4 pt-2 text-lg font-bold">
              <span>Total</span><span>{formatNaira(bundle.total)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Checkout details</CardTitle>
            <CardDescription>Payment is verified by ExamNova before any PINs are issued.</CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentForm
              itemType="bundle"
              categoryId={categoryId}
              fields={fields}
              publicKey={process.env.SQUADCO_PUBLIC_KEY || process.env.NEXT_PUBLIC_SQUADCO_PUBLIC_KEY || ""}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
