"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import { validatePin } from "@/app/actions/subjects"

const formSchema = z.object({
  pin: z.string().regex(/^[A-Z0-9]{6,12}$/, { message: "Enter the letters and numbers from your PIN" }),
})

export default function PinEntryForm() {
  const router = useRouter()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [activeBundleSubjects, setActiveBundleSubjects] = useState<Array<{ subject_id: number; subject_title: string; starts_at: Date | string; expires_at: Date | string }>>([])
  const [bundlePin, setBundlePin] = useState("")
  const [validationError, setValidationError] = useState<string | null>(null)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      pin: "",
    },
  })

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true)
    setValidationError(null)

    try {
      const normalizedPin = values.pin.trim().toUpperCase()
      const result = await validatePin(normalizedPin)

      if (result.success && result.bundle) {
        setBundlePin(normalizedPin)
        setActiveBundleSubjects(result.subjects)
        toast({ title: "Bundle PIN validated", description: "Choose one of the subjects that is currently active." })
      } else if (result.success && !result.bundle) {
        toast({ title: "PIN validated", description: "Your subject is active." })
        router.push(`/content/${result.pin.subject_id}?pin=${encodeURIComponent(normalizedPin)}`)
      } else {
        setValidationError(result.error || "PIN not valid. Check the code and try again.")
      }
    } catch {
      setValidationError("We could not validate the PIN right now. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="pin"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Your PIN</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter your PIN"
                  {...field}
                  value={field.value}
                  onChange={(event) => {
                    field.onChange(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))
                    setActiveBundleSubjects([])
                    setBundlePin("")
                    setValidationError(null)
                  }}
                  className="text-center tracking-wider text-lg"
                  autoComplete="off"
                  maxLength={12}
                  aria-label="Access PIN"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {validationError && (
          <p role="alert" aria-live="polite" className="text-sm text-destructive">
            {validationError}
          </p>
        )}

        <Button type="submit" className="w-full bg-green-600 hover:bg-green-700" disabled={isLoading}>
          {isLoading ? "Validating..." : "Access Content"}
        </Button>
        {activeBundleSubjects.length > 0 && (
          <section aria-labelledby="active-bundle-subjects" className="flex flex-col gap-3">
            <h2 id="active-bundle-subjects" className="font-semibold">Choose an active subject</h2>
            {activeBundleSubjects.map((subject) => (
              <Button key={subject.subject_id} type="button" variant="outline" className="justify-between" onClick={() => router.push(`/content/${subject.subject_id}?pin=${encodeURIComponent(bundlePin)}`)}>
                <span>{subject.subject_title}</span>
                <span className="text-xs text-muted-foreground">Available now</span>
              </Button>
            ))}
          </section>
        )}
      </form>
    </Form>
  )
}
