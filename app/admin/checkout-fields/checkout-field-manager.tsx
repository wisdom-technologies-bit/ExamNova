"use client"

import { FormEvent, useState } from "react"
import { useRouter } from "next/navigation"
import { deleteCheckoutField, saveCheckoutField } from "@/app/actions/checkout-fields"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type CheckoutField = {
  id: string
  field_key: string
  label: string
  field_type: "text" | "email" | "tel" | "number" | "select" | "textarea"
  is_required: boolean
  options: string[]
  is_active: boolean
  sort_order: number
  category_id: number | null
}

type Category = { id: number; name: string }

const blankField = {
  id: "",
  fieldKey: "",
  label: "",
  fieldType: "text" as CheckoutField["field_type"],
  isRequired: false,
  isActive: true,
  optionsText: "",
  sortOrder: 0,
  categoryId: "",
}

export default function CheckoutFieldManager({ fields, categories }: { fields: CheckoutField[]; categories: Category[] }) {
  const router = useRouter()
  const [draft, setDraft] = useState(blankField)
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    setStatus("")
    const result = await saveCheckoutField({
      id: draft.id || undefined,
      fieldKey: draft.fieldKey,
      label: draft.label,
      fieldType: draft.fieldType,
      isRequired: draft.isRequired,
      isActive: draft.isActive,
      options: draft.optionsText.split("\n").map((option) => option.trim()).filter(Boolean),
      sortOrder: Number(draft.sortOrder),
      categoryId: draft.categoryId ? Number(draft.categoryId) : null,
    })
    setStatus(result.success ? "Field saved." : result.error || "Could not save field.")
    if (result.success) {
      setDraft(blankField)
      router.refresh()
    }
    setIsSaving(false)
  }

  function editField(field: CheckoutField) {
    setDraft({
      id: field.id,
      fieldKey: field.field_key,
      label: field.label,
      fieldType: field.field_type,
      isRequired: field.is_required,
      isActive: field.is_active,
      optionsText: field.options.join("\n"),
      sortOrder: field.sort_order,
      categoryId: field.category_id == null ? "" : String(field.category_id),
    })
    setStatus("")
  }

  async function removeField(id: string) {
    if (!window.confirm("Remove this checkout field? Existing order data will remain.")) return
    const result = await deleteCheckoutField(id)
    setStatus(result.success ? "Field removed." : result.error || "Could not remove field.")
    if (result.success) router.refresh()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <Card>
        <CardHeader>
          <CardTitle>{draft.id ? "Edit checkout field" : "Add checkout field"}</CardTitle>
          <CardDescription>Only collect information needed to provide exam access or support. Avoid passwords and financial details.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="fieldLabel" className="text-sm font-medium">Label</label>
              <Input id="fieldLabel" value={draft.label} maxLength={120} required onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="fieldKey" className="text-sm font-medium">Field key</label>
              <Input id="fieldKey" value={draft.fieldKey} maxLength={64} pattern="[a-z][a-z0-9_]{1,63}" required onChange={(event) => setDraft({ ...draft, fieldKey: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} />
              <p className="text-xs text-muted-foreground">Lowercase letters, numbers, and underscores; keep the key stable after orders are created.</p>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="fieldType" className="text-sm font-medium">Input type</label>
              <select id="fieldType" value={draft.fieldType} onChange={(event) => setDraft({ ...draft, fieldType: event.target.value as CheckoutField["field_type"] })} className="h-10 rounded-md border bg-background px-3 text-sm">
                <option value="text">Short text</option>
                <option value="email">Email</option>
                <option value="tel">Phone</option>
                <option value="number">Numbers only</option>
                <option value="select">Select list</option>
                <option value="textarea">Long text</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="fieldCategory" className="text-sm font-medium">Apply to exam category</label>
              <select id="fieldCategory" value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })} className="h-10 rounded-md border bg-background px-3 text-sm">
                <option value="">All exam categories</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              <p className="text-xs text-muted-foreground">Category-specific fields appear only for purchases in the selected exam category.</p>
            </div>
            {draft.fieldType === "select" && (
              <div className="flex flex-col gap-2">
                <label htmlFor="fieldOptions" className="text-sm font-medium">Options (one per line)</label>
                <Textarea id="fieldOptions" value={draft.optionsText} maxLength={1600} rows={4} onChange={(event) => setDraft({ ...draft, optionsText: event.target.value })} />
              </div>
            )}
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.isRequired} onChange={(event) => setDraft({ ...draft, isRequired: event.target.checked })} />Required</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })} />Show at checkout</label>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="sortOrder" className="text-sm font-medium">Display order</label>
              <Input id="sortOrder" type="number" min={0} max={1000} value={draft.sortOrder} onChange={(event) => setDraft({ ...draft, sortOrder: Number(event.target.value) })} />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={isSaving}>{isSaving ? "Saving…" : draft.id ? "Save changes" : "Add field"}</Button>
              {draft.id && <Button type="button" variant="outline" onClick={() => setDraft(blankField)}>Cancel</Button>}
            </div>
            {status && <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{status}</p>}
          </form>
        </CardContent>
      </Card>

      <section className="flex flex-col gap-4" aria-labelledby="configured-fields-heading">
        <div>
          <h2 id="configured-fields-heading" className="text-lg font-semibold">Configured fields</h2>
          <p className="mt-1 text-sm text-muted-foreground">Field values are saved with order records for support and fulfillment.</p>
        </div>
        {fields.length === 0 && <p className="rounded-md border p-4 text-sm text-muted-foreground">No additional fields are active.</p>}
        {fields.map((field) => (
          <Card key={field.id}>
            <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">{field.label}{field.is_required ? " · required" : ""}</p>
                <p className="text-sm text-muted-foreground">{field.field_key} · {field.field_type} · {categories.find((category) => category.id === field.category_id)?.name ?? "All categories"} · {field.is_active ? "active" : "hidden"}</p>
                {field.field_type === "select" && <p className="mt-1 text-xs text-muted-foreground">{field.options.join(", ")}</p>}
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => editField(field)}>Edit</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => removeField(field.id)}>Remove</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  )
}
