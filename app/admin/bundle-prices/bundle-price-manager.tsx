"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { saveBundlePrice } from "@/app/actions/exam-bundles"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

type Option = { subcategory_id: number; subcategory_name: string; category_id: number; category_name: string; price: number | string | null }

export default function BundlePriceManager({ options }: { options: Option[] }) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState(String(options[0]?.subcategory_id ?? ""))
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(options.map((option) => [String(option.subcategory_id), option.price == null ? "" : String(option.price)])))
  const [status, setStatus] = useState("")
  const [saving, setSaving] = useState(false)
  const selected = options.find((option) => String(option.subcategory_id) === selectedId)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    setSaving(true)
    setStatus("")
    const price = prices[selectedId] ?? ""
    const result = await saveBundlePrice(selected.subcategory_id, price)
    setSaving(false)
    setStatus(result.success ? "Bundle price saved." : result.error ?? "Unable to save price.")
    if (result.success) router.refresh()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Configure a bundle</CardTitle>
          <CardDescription>Choose one exam category, then its subcategory, and set a fixed amount.</CardDescription>
        </CardHeader>
        <CardContent>
          {options.length === 0 ? <p className="text-sm text-muted-foreground">Create an exam subcategory before setting bundle prices.</p> : (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor="bundleSubcategory" className="text-sm font-medium">Exam subcategory</label>
                <select id="bundleSubcategory" value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setStatus("") }} className="h-10 rounded-md border bg-background px-3 text-sm">
                  {options.map((option) => <option key={option.subcategory_id} value={option.subcategory_id}>{option.category_name} — {option.subcategory_name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="bundlePrice" className="text-sm font-medium">Bundle price (₦)</label>
                <Input id="bundlePrice" type="number" min="0.01" max="1000000" step="0.01" required value={prices[selectedId] ?? ""} onChange={(event) => setPrices({ ...prices, [selectedId]: event.target.value })} inputMode="decimal" />
              </div>
              <Button type="submit" disabled={saving || !selected}>{saving ? "Saving…" : "Save bundle price"}</Button>
              {status && <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{status}</p>}
            </form>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Current prices</CardTitle><CardDescription>Unpriced bundles are not available at checkout.</CardDescription></CardHeader>
        <CardContent className="flex flex-col gap-3">
          {options.map((option) => <button key={option.subcategory_id} type="button" onClick={() => setSelectedId(String(option.subcategory_id))} className="flex items-center justify-between gap-3 rounded-md border p-3 text-left hover:bg-muted/50">
            <span className="flex min-w-0 flex-col"><span className="truncate font-medium">{option.subcategory_name}</span><span className="truncate text-xs text-muted-foreground">{option.category_name}</span></span>
            <span className="shrink-0 text-sm tabular-nums">{option.price == null ? "Not set" : `₦${Number(option.price).toLocaleString("en-NG", { minimumFractionDigits: 2 })}`}</span>
          </button>)}
        </CardContent>
      </Card>
    </div>
  )
}
