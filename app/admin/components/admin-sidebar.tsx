"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { BarChart, Book, FileText, Home, Mail, Menu, Package, LogOut, Settings, SlidersHorizontal, X, Tags, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { logoutAdmin } from "@/app/actions/admin"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

type AdminRoute = { label: string; icon: LucideIcon; href: string; active: boolean }

function SidebarContent({ routes, onNavigate }: { routes: AdminRoute[]; onNavigate: () => void }) {
  return (
    <>
      <div className="flex h-14 items-center border-b px-4">
        <Link href="/admin" className="flex items-center gap-2 font-semibold" onClick={onNavigate}>
          <span className="text-xl font-bold text-primary">ExamNova</span>
        </Link>
      </div>
      <div className="flex-1 overflow-auto py-2">
        <nav aria-label="Admin navigation" className="grid items-start gap-1 px-2 text-sm font-medium">
          {routes.map((route) => (
            <Link
              key={route.href}
              href={route.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors",
                route.active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
              onClick={onNavigate}
            >
              <route.icon aria-hidden="true" />
              {route.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mt-auto p-4">
        <form action={logoutAdmin}>
          <Button type="submit" variant="outline" className="w-full justify-start text-muted-foreground">
            <LogOut data-icon="inline-start" />
            Logout
          </Button>
        </form>
      </div>
    </>
  )
}

export default function AdminSidebar() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const closeMenu = () => setOpen(false)

  const routes: AdminRoute[] = [
    { label: "Dashboard", icon: Home, href: "/admin", active: pathname === "/admin" },
    { label: "Categories", icon: Package, href: "/admin/categories", active: pathname.startsWith("/admin/categories") },
    { label: "Subjects", icon: Book, href: "/admin/subjects", active: pathname.startsWith("/admin/subjects") },
    { label: "Posts", icon: FileText, href: "/admin/posts", active: pathname.startsWith("/admin/posts") },
    { label: "Contact Messages", icon: Mail, href: "/admin/contact", active: pathname.startsWith("/admin/contact") },
    { label: "Payments", icon: BarChart, href: "/admin/payments", active: pathname === "/admin/payments" },
    { label: "Security", icon: Settings, href: "/admin/security", active: pathname === "/admin/security" },
    { label: "Checkout Fields", icon: SlidersHorizontal, href: "/admin/checkout-fields", active: pathname.startsWith("/admin/checkout-fields") },
    { label: "Bundle Prices", icon: Tags, href: "/admin/bundle-prices", active: pathname.startsWith("/admin/bundle-prices") },
  ]

  return (
    <>
      <div className="fixed left-0 top-0 z-50 flex h-14 w-full items-center border-b bg-background px-4 md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={open ? "Close admin navigation" : "Open admin navigation"}>
              {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-[240px] flex-col p-0">
            <SheetTitle className="sr-only">Admin navigation</SheetTitle>
            <SidebarContent routes={routes} onNavigate={closeMenu} />
          </SheetContent>
        </Sheet>
        <Link href="/admin" className="ml-2 text-xl font-bold tracking-tight text-primary">ExamNova</Link>
      </div>
      <div className="hidden h-full w-full flex-col border-r bg-muted/50 md:flex">
        <SidebarContent routes={routes} onNavigate={closeMenu} />
      </div>
    </>
  )
}
