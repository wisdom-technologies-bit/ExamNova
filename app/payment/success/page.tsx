import Link from "next/link"
import { redirect } from "next/navigation"
import { CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { formatNaira } from "@/lib/utils"
import { verifySquadPayment } from "@/lib/payment"
import { fulfillVerifiedSquadPayment } from "@/lib/payment-fulfillment"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Payment confirmation - ExamNova",
  robots: { index: false, follow: false },
}

export default async function PaymentSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string }>
}) {
  const { reference } = await searchParams
  if (!reference || reference.length > 128) redirect("/")

  const verification = await verifySquadPayment(reference)
  if (!verification.success) redirect("/")

  const result = await fulfillVerifiedSquadPayment(reference, verification.data)
  if (!result.success || !result.pins.length) redirect("/")

  const pins = result.pins as Array<{
    subject_id: number
    subject_title: string
    pin_code: string
    bundle_pin_code: string | null
    starts_at: Date | string
    expires_at: Date | string
    amount: number | string
  }>
  const total = pins.reduce((sum, pin) => sum + Number(pin.amount), 0)
  const bundlePinCode = pins.find((pin) => pin.bundle_pin_code)?.bundle_pin_code
  const startsAt = (value: Date | string) => new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos",
  })

  return (
    <div className="container mx-auto max-w-2xl py-10">
      <Card>
        <CardHeader className="text-center">
          <div className="mb-4 flex justify-center"><CheckCircle className="h-14 w-14 text-primary" aria-hidden="true" /></div>
          <CardTitle className="text-2xl">Payment successful</CardTitle>
          <CardDescription>Your payment has been verified and your access PINs are ready.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {bundlePinCode && (
            <div className="rounded-md border bg-muted/50 p-4">
              <h2 className="font-semibold">Shared bundle PIN</h2>
              <code className="mt-2 inline-block rounded bg-background px-3 py-2 text-lg font-bold tracking-widest">{bundlePinCode}</code>
              <p className="mt-2 text-sm text-muted-foreground">Enter this PIN on the PIN page to choose a subject that is currently active. Subjects outside their activation window will not appear yet.</p>
            </div>
          )}
          <div className="rounded-md border bg-muted/50 p-4">
            <h2 className="font-semibold">Your individual subject PINs</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {pins.map((pin: { subject_id: number; subject_title: string; pin_code: string; starts_at: Date | string; expires_at: Date | string }) => (
                <li key={pin.subject_id} className="flex flex-col gap-1 border-b pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{pin.subject_title}</p>
                    <p className="text-sm text-muted-foreground">Active {startsAt(pin.starts_at)} · expires {startsAt(pin.expires_at)}</p>
                  </div>
                  <code className="rounded bg-background px-3 py-2 text-lg font-bold tracking-widest">{pin.pin_code}</code>
                </li>
              ))}
            </ul>
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Subjects</dt><dd className="font-medium">{pins.length}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Total paid</dt><dd className="font-medium">{formatNaira(total)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Reference</dt><dd className="break-all text-right font-medium">{reference}</dd></div>
          </dl>
          <p className="rounded-md bg-muted p-4 text-sm">A copy of your PINs was sent to the email address used at checkout.</p>
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          <Link href="/pin" className="w-full"><Button className="w-full">Enter a PIN</Button></Link>
          <Link href="/" className="w-full"><Button variant="outline" className="w-full">Return home</Button></Link>
        </CardFooter>
      </Card>
    </div>
  )
}
