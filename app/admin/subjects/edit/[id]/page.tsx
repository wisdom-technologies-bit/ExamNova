"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { useToast } from "@/components/ui/use-toast"
import { ImageUpload } from "@/components/image-upload"
import { updateSubject, getSubjectById } from "@/app/actions/subjects"

const formSchema = z.object({
  title: z.string().min(3, { message: "Title must be at least 3 characters" }),
  price: z.number().min(1, { message: "Price must be at least 1" }),
  content: z.string().min(10, { message: "Content must be at least 10 characters" }),
  subcategoryId: z.number().min(1, { message: "Please select a subcategory" }),
  isFeatured: z.boolean(),
  imageUrl: z.string().optional(),
})

export default function EditSubjectPage() {
  const router = useRouter()
  const params = useParams()
  const subjectId = Number.parseInt(params.id as string)

  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingSubject, setIsLoadingSubject] = useState(true)
  const [subcategories, setSubcategories] = useState<Array<{ id: number; name: string; category_name: string }>>([])
  const [subject, setSubject] = useState<{ id: number; title: string; price: number | string; content: string; subcategory_id: number; is_featured: boolean; image_url?: string | null } | null>(null)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      price: 0,
      content: "",
      subcategoryId: 0,
      isFeatured: false,
      imageUrl: "",
    },
  })

  useEffect(() => {
    if (!Number.isSafeInteger(subjectId) || subjectId <= 0) return

    async function fetchSubcategories() {
      try {
        const response = await fetch("/api/subcategories")
        const data = await response.json()
        setSubcategories(data)
      } catch (error) {
        console.error("Failed to fetch subcategories:", error)
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load subcategories. Please try again.",
        })
      }
    }

    async function fetchSubject() {
      try {
        const data = await getSubjectById(subjectId)

        if (!data) {
          throw new Error("Subject not found")
        }

        setSubject({
          id: Number(data.id),
          title: String(data.title),
          price: data.price,
          content: String(data.content),
          subcategory_id: Number(data.subcategory_id),
          is_featured: Boolean(data.is_featured),
          image_url: typeof data.image_url === "string" ? data.image_url : null,
        })

        // Set form values
        form.reset({
          title: data.title,
          price: Number(data.price),
          content: data.content,
          subcategoryId: data.subcategory_id,
          isFeatured: data.is_featured,
          imageUrl: data.image_url || "",
        })
      } catch (error) {
        console.error("[v0] Failed to fetch subject:", error)
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load subject. Please try again.",
        })
      } finally {
        setIsLoadingSubject(false)
      }
    }

    fetchSubcategories()
    fetchSubject()
  }, [subjectId, form, toast])

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true)

    try {
      const result = await updateSubject(
        subjectId,
        values.title,
        values.price,
        values.content,
        values.subcategoryId,
        values.isFeatured,
        values.imageUrl || undefined,
      )

      if (result.success) {
        toast({
          title: "Subject Updated",
          description: "The subject has been updated successfully.",
        })

        router.push("/admin/subjects")
      } else {
        toast({
          variant: "destructive",
          title: "Failed to Update",
          description: result.error || "Something went wrong. Please try again.",
        })
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Something went wrong. Please try again.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (!Number.isSafeInteger(subjectId) || subjectId <= 0) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="mb-4 font-semibold text-destructive">Invalid subject ID</p>
          <Button onClick={() => router.push("/admin/subjects")}>Go Back</Button>
        </div>
      </div>
    )
  }

  if (isLoadingSubject) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    )
  }

  if (!subject) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-500 font-semibold mb-4">Subject not found</p>
          <Button onClick={() => router.push("/admin/subjects")}>Go Back</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Edit Subject</h1>
        <Button variant="outline" onClick={() => router.push("/admin/subjects")}>
          Cancel
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subject Details</CardTitle>
          <CardDescription>Edit the subject information.</CardDescription>
        </CardHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-6">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Mathematics" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price (NGN)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        value={field.value}
                        onChange={(event) => field.onChange(event.target.value === "" ? 0 : Number(event.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="subcategoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subcategory</FormLabel>
                    <Select onValueChange={(value) => field.onChange(Number(value))} value={String(field.value)}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a subcategory" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {subcategories.map((subcategory) => (
                          <SelectItem key={subcategory.id} value={subcategory.id.toString()}>
                            {subcategory.name} ({subcategory.category_name})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="imageUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Image</FormLabel>
                    <FormControl>
                      <ImageUpload value={field.value || ""} onChange={field.onChange} className="mt-2" />
                    </FormControl>
                    <FormDescription>Upload an image for this subject. This is optional.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Enter the subject content here..." className="min-h-32" {...field} />
                    </FormControl>
                    <FormDescription>
                      You can use HTML tags for formatting. This content will be displayed to users who have purchased
                      access.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isFeatured"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>Featured Subject</FormLabel>
                      <FormDescription>
                        Featured subjects will be displayed prominently on the homepage.
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter>
              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700" disabled={isLoading}>
                {isLoading ? "Updating..." : "Update Subject"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  )
}
