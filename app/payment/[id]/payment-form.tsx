"use client"

import { useState } from "react"
import Script from "next/script"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"

type CheckoutField = {
  field_key: string
  label: string
  field_type: "text" | "email" | "tel" | "number" | "select" | "textarea"
  is_required: boolean
  options: string[]
}

type PurchaseDetails = {
  itemType?: "subject" | "bundle"
  subject?: { id: number; price: number | string }
  categoryId?: number
  fields?: CheckoutField[]
  activationManaged?: boolean
  activationMessage?: string
  publicKey: string
}

type SquadModalOptions = {
  key: string
  email: string
  amount: number
  currency_code: "NGN"
  transaction_ref: string
  customer_name: string
  metadata: { orderReference: string }
  onLoad: () => void
  onClose: () => void
  onSuccess: () => void
}

declare global {
  interface Window {
    squad?: new (options: SquadModalOptions) => {
      setup: () => void
      open: () => void
    }
  }
}

const formSchema = z.object({
  email: z.string().trim().email({ message: "Please enter a valid email address" }).max(254),
  fullName: z.string().trim().min(2, { message: "Enter your full name" }).max(120),
})

export default function PaymentForm({
  itemType = "subject",
  subject,
  categoryId,
  fields = [],
  activationManaged = false,
  activationMessage,
  publicKey,
}: PurchaseDetails) {
  const { toast } = useToast()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [isSquadReady, setIsSquadReady] = useState(false)
  const [isSquadScriptFailed, setIsSquadScriptFailed] = useState(false)
  const [activationDate, setActivationDate] = useState("")
  const [customFields, setCustomFields] = useState<Record<string, string>>({})
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", fullName: "" },
  })

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!publicKey || !isSquadReady || !window.squad) {
      toast({
        variant: "destructive",
        title: "Secure checkout unavailable",
        description: "The payment form is still loading. Please try again in a moment.",
      })
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch("/api/payment/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType,
          subjectId: subject?.id,
          categoryId,
          email: values.email,
          fullName: values.fullName,
          activationDate: activationDate || undefined,
          customFields,
        }),
      })
      const result = await response.json()
      if (
        !response.ok ||
        typeof result.transaction_ref !== "string" ||
        !Number.isSafeInteger(result.amount_minor) ||
        result.amount_minor <= 0
      ) {
        throw new Error(result.error || "Payment could not be started")
      }

      const squadCheckout = new window.squad!({
        key: publicKey,
        email: values.email,
        amount: result.amount_minor,
        currency_code: "NGN",
        transaction_ref: result.transaction_ref,
        customer_name: values.fullName,
        metadata: { orderReference: result.transaction_ref },
        onLoad: () => undefined,
        onClose: () => setIsLoading(false),
        onSuccess: () => router.push(`/payment/success?reference=${encodeURIComponent(result.transaction_ref)}`),
      })
      squadCheckout.setup()
      squadCheckout.open()
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Payment unavailable",
        description: error instanceof Error ? error.message : "Please try again later.",
      })
      setIsLoading(false)
    }
  }

  const todayInNigeria = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date())

  return (
    <>
      <Script
        src="https://checkout.squadco.com/widget/squad.min.js"
        strategy="afterInteractive"
        onReady={() => setIsSquadReady(true)}
        onError={() => setIsSquadScriptFailed(true)}
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <FormField
          control={form.control}
          name="fullName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full name</FormLabel>
              <FormControl><Input autoComplete="name" placeholder="Your full name" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl><Input type="email" autoComplete="email" placeholder="you@example.com" {...field} /></FormControl>
              <FormDescription>Your access PINs will be sent to this email address.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {activationManaged ? (
          <p className="rounded-md bg-muted p-3 text-sm text-foreground">{activationMessage || "Activation is scheduled by the administrator."}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <label htmlFor="activationDate" className="text-sm font-medium">Access starts (Nigeria time)</label>
            <Input
              id="activationDate"
              type="date"
              min={todayInNigeria}
              value={activationDate}
              onChange={(event) => setActivationDate(event.target.value)}
            />
              <p className="text-sm text-muted-foreground">For older subjects, leave blank to activate as soon as payment is verified. Access lasts 24 hours from activation.</p>
          </div>
        )}

        {fields.map((field) => (
          <div key={field.field_key} className="flex flex-col gap-2">
            <label htmlFor={field.field_key} className="text-sm font-medium">
              {field.label}{field.is_required ? " *" : ""}
            </label>
            {field.field_type === "textarea" ? (
              <Textarea
                id={field.field_key}
                value={customFields[field.field_key] || ""}
                required={field.is_required}
                maxLength={1000}
                onChange={(event) => setCustomFields((current) => ({ ...current, [field.field_key]: event.target.value }))}
              />
            ) : field.field_type === "select" ? (
              <select
                id={field.field_key}
                value={customFields[field.field_key] || ""}
                required={field.is_required}
                onChange={(event) => setCustomFields((current) => ({ ...current, [field.field_key]: event.target.value }))}
                className="h-10 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Choose an option</option>
                {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            ) : (
              <Input
                id={field.field_key}
                type={field.field_type === "number" ? "text" : field.field_type}
                inputMode={field.field_type === "number" ? "numeric" : undefined}
                pattern={field.field_type === "number" ? "[0-9]*" : undefined}
                value={customFields[field.field_key] || ""}
                required={field.is_required}
                maxLength={field.field_type === "number" ? 15 : 200}
                onChange={(event) => {
                  const value = field.field_type === "number"
                    ? event.target.value.replace(/[^0-9]/g, "").slice(0, 15)
                    : event.target.value
                  setCustomFields((current) => ({ ...current, [field.field_key]: value }))
                }}
              />
            )}
          </div>
        ))}

        {!publicKey ? (
          <p role="alert" className="text-sm text-destructive">Secure checkout is not configured. Please contact support.</p>
        ) : isSquadScriptFailed ? (
          <p role="alert" className="text-sm text-destructive">Secure checkout could not load. Please refresh and try again.</p>
        ) : null}
        <Button type="submit" className="w-full" disabled={isLoading || !publicKey || !isSquadReady || isSquadScriptFailed}>
          {isLoading ? "Opening secure checkout…" : !isSquadReady ? "Loading secure checkout…" : "Continue to secure checkout"}
        </Button>
        </form>
      </Form>
    </>
  )
}
