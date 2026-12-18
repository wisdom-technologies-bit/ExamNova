"use client"

import { FormEvent, useState } from "react"
import { changeAdminPassword } from "@/app/actions/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function AdminSecurityPage() {
  const [message, setMessage] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage("")
    setIsSaving(true)
    const form = event.currentTarget
    const formData = new FormData(form)
    const result = await changeAdminPassword(
      String(formData.get("currentPassword") ?? ""),
      String(formData.get("newPassword") ?? ""),
    )
    setMessage(result.success ? "Password updated. Other admin sessions were signed out." : result.error || "Unable to update password")
    if (result.success) form.reset()
    setIsSaving(false)
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Account security</h1>
        <p className="mt-2 text-sm text-muted-foreground">Change your admin password and invalidate other active sessions.</p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Update password</CardTitle>
          <CardDescription>Use a unique password with at least 12 characters.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="currentPassword" className="text-sm font-medium">Current password</label>
              <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} className="h-10 rounded-md border bg-background px-3 text-sm" />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="newPassword" className="text-sm font-medium">New password</label>
              <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={12} required maxLength={128} className="h-10 rounded-md border bg-background px-3 text-sm" />
            </div>
            <Button type="submit" disabled={isSaving}>{isSaving ? "Updating…" : "Update password"}</Button>
            {message && <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{message}</p>}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
