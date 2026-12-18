import Image from "next/image"
import Link from "next/link"
import { ArrowDown, KeyRound } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function HomeHero() {
  return (
    <>
      <section className="bg-muted/60">
        <div className="container grid items-center gap-10 py-10 md:grid-cols-[1fr_0.95fr] md:py-16 lg:gap-16 lg:py-20">
          <div className="flex flex-col items-start gap-6">
            <p className="rounded-full border bg-background px-4 py-2 text-sm font-medium text-primary">
              WAEC · NECO · NABTEB
            </p>
            <div className="flex flex-col gap-4">
              <h1 className="max-w-2xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                Access WAEC, NECO & NABTEB exam EXPO instantly.
              </h1>
              <p className="max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                Choose a subject or bundle every subject for an exam. Pay securely, choose when access begins, and use your PIN when you&apos;re ready.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button asChild size="lg">
                <Link href="#exam-categories">Explore exams <ArrowDown data-icon="inline-end" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/pin"><KeyRound data-icon="inline-start" /> Enter a PIN</Link>
              </Button>
            </div>
            <ol className="grid w-full gap-3 border-t pt-5 text-sm sm:grid-cols-3 md:max-w-xl">
              <li className="flex items-center gap-2"><span className="font-mono text-primary">01</span> Choose your exam</li>
              <li className="flex items-center gap-2"><span className="font-mono text-primary">02</span> Set activation date</li>
              <li className="flex items-center gap-2"><span className="font-mono text-primary">03</span> Unlock with a PIN</li>
            </ol>
          </div>
          <div className="relative overflow-hidden rounded-xl border bg-background p-2 shadow-sm">
            <Image
              src="/images/examnova-study-hero.png"
              alt="A student preparing for exams at a desk with notebooks and practice papers"
              width={1200}
              height={900}
              priority
              className="aspect-[4/3] w-full rounded-lg object-cover"
              sizes="(max-width: 768px) 100vw, 48vw"
            />
            <div className="flex items-center justify-between gap-4 px-3 py-4">
              <div>
                <p className="text-sm font-semibold">Access built around your schedule</p>
                <p className="mt-1 text-sm text-muted-foreground">Every PIN starts on the date you choose.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
