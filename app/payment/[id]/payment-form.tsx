"use client"

import { useState } from "react"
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
  field_type: "text" | "email" | "tel" | "select" | "textarea"
  is_required: boolean
  options: string[]
}

type PurchaseDetails = {
  itemType?: "subject" | "bundle"
  subject?: { id: number; price: number | string }
  categoryId?: number
  fields?: CheckoutField[]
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
}: PurchaseDetails) {
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [activationDate, setActivationDate] = useState("")
  const [customFields, setCustomFields] = useState<Record<string, string>>({})
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", fullName: "" },
  })

  async function onSubmit(values: z.infer<typeof formSchema>) {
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
      if (!response.ok || typeof result.checkout_url !== "string") {
        throw new Error(result.error || "Payment could not be started")
      }
      window.location.assign(result.checkout_url)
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

        <div className="flex flex-col gap-2">
          <label htmlFor="activationDate" className="text-sm font-medium">Access starts (Nigeria time)</label>
          <Input
            id="activationDate"
            type="date"
            min={todayInNigeria}
            value={activationDate}
            onChange={(event) => setActivationDate(event.target.value)}
          />
          <p className="text-sm text-muted-foreground">Leave blank to activate as soon as payment is verified. Access lasts 24 hours from activation.</p>
        </div>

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
                type={field.field_type}
                value={customFields[field.field_key] || ""}
                required={field.is_required}
                maxLength={200}
                onChange={(event) => setCustomFields((current) => ({ ...current, [field.field_key]: event.target.value }))}
              />
            )}
          </div>
        ))}

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Opening secure checkout…" : "Continue to secure checkout"}
        </Button>
      </form>
    </Form>
  )
}
