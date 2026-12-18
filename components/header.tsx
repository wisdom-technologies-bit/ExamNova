"use client"

import Link from "next/link"
import { useState } from "react"
import { Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const examLinks = [
  { label: "WAEC", href: "/exams/waec" },
  { label: "NECO", href: "/exams/neco" },
  { label: "NABTEB", href: "/exams/nabteb" },
]

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const closeMenu = () => setIsMenuOpen(false)

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="ExamNova home">
          <span className="text-xl font-bold tracking-tight text-primary">ExamNova</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-6 md:flex">
          <Link href="/" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">Home</Link>
          {examLinks.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">{item.label}</Link>
          ))}
          <Link href="/contact" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">Contact</Link>
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <Button asChild variant="outline"><Link href="/pin">Enter PIN</Link></Button>
        </div>
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-md text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-navigation"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      <nav
        id="mobile-navigation"
        aria-label="Mobile navigation"
        className={cn("fixed inset-x-0 top-16 z-50 h-[calc(100dvh-4rem)] overflow-auto border-t bg-background p-6 md:hidden", !isMenuOpen && "hidden")}
        hidden={!isMenuOpen}
      >
        <div className="flex flex-col gap-5">
          <Link href="/" className="text-lg font-medium hover:text-primary" onClick={closeMenu}>Home</Link>
          {examLinks.map((item) => (
            <Link key={item.href} href={item.href} className="text-lg font-medium hover:text-primary" onClick={closeMenu}>{item.label}</Link>
          ))}
          <Link href="/contact" className="text-lg font-medium hover:text-primary" onClick={closeMenu}>Contact</Link>
          <Button asChild variant="outline" className="mt-2 w-full"><Link href="/pin" onClick={closeMenu}>Enter PIN</Link></Button>
        </div>
      </nav>
    </header>
  )
}
