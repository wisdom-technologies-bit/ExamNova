import Link from "next/link"

const examLinks = [
  { label: "WAEC", href: "/exams/waec" },
  { label: "NECO", href: "/exams/neco" },
  { label: "NABTEB", href: "/exams/nabteb" },
]

export default function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="container grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr] md:py-12">
        <div className="flex flex-col gap-3">
          <Link href="/" className="w-fit text-lg font-bold tracking-tight text-primary">ExamNova</Link>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Subject-based exam preparation for WAEC, NECO, and NABTEB, with access you can schedule.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Exams</h2>
          <ul className="flex flex-col gap-2">
            {examLinks.map((item) => (
              <li key={item.href}><Link href={item.href} className="text-sm text-muted-foreground hover:text-primary">{item.label}</Link></li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Need help?</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Find your subject, enter an access PIN, or contact our support team.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/pin" className="text-sm font-medium text-primary hover:underline">Enter PIN</Link>
            <Link href="/contact" className="text-sm font-medium text-primary hover:underline">Contact support</Link>
          </div>
        </div>
        <div className="border-t pt-5 md:col-span-3">
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} ExamNova. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
