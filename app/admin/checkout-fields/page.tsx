import CheckoutFieldManager from "./checkout-field-manager"
import { getCheckoutCategoriesForAdmin, getCheckoutFieldsForAdmin } from "@/app/actions/checkout-fields"

export const metadata = { title: "Checkout fields - ExamNova Admin" }

export default async function CheckoutFieldsPage() {
  const [fields, categories] = await Promise.all([getCheckoutFieldsForAdmin(), getCheckoutCategoriesForAdmin()])
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Checkout fields</h1>
        <p className="mt-2 text-sm text-muted-foreground">Configure optional information collected with subject and exam bundle orders.</p>
      </header>
      <CheckoutFieldManager fields={fields} categories={categories} />
    </div>
  )
}
