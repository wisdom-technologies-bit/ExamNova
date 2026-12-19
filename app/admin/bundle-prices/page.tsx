import { redirect } from "next/navigation"
import { getAdminSession } from "@/lib/admin-auth"
import { getBundlePriceOptions } from "@/app/actions/exam-bundles"
import BundlePriceManager from "./bundle-price-manager"

export const revalidate = 0

export default async function BundlePricesPage() {
  if (!await getAdminSession()) redirect("/admin-access")
  const options = await getBundlePriceOptions()
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6 md:p-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-primary">Pricing settings</p>
        <h1 className="text-3xl font-semibold tracking-tight">Subcategory bundle prices</h1>
        <p className="max-w-2xl text-muted-foreground">Set one fixed price for each exam subcategory bundle. The checkout price is not calculated from individual subject prices.</p>
      </header>
      <BundlePriceManager options={options} />
    </main>
  )
}
