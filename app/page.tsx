import {
  ArrowRight,
  Check,
  HandCoins,
  ReceiptText,
  Scale,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/shared/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const features = [
  {
    icon: ReceiptText,
    title: "Split it your way",
    description:
      "Record rent, groceries and bills with an equal split or exact custom shares, rounded to the paisa.",
  },
  {
    icon: Scale,
    title: "See who owes whom",
    description:
      "Every member sees what they paid, their share and their live balance for the current cycle.",
  },
  {
    icon: HandCoins,
    title: "Settle with confidence",
    description:
      "Follow suggested transfers, then confirm payments so settled amounts are never double-counted.",
  },
];

const steps = [
  {
    number: "01",
    title: "Add an expense",
    description: "Log rent, groceries, or a bill in a few taps.",
  },
  {
    number: "02",
    title: "Split fairly",
    description: "Choose equal or exact shares. The math stays precise.",
  },
  {
    number: "03",
    title: "Settle up",
    description: "Follow suggested transfers and confirm when paid.",
  },
];

const highlights = [
  "Made for 3–4 flatmates",
  "No payment gateway",
  "Clear confirmation trail",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="border-b border-border/80 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-8 lg:py-24">
          <div>
            <Badge variant="outline" className="mb-5">
              <ShieldCheck aria-hidden />
              Private to your flat
            </Badge>

            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Shared expenses, without the spreadsheet.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
              FlatMate keeps rent, groceries and bills fair for your flat. Track
              who paid, who owes what, and settle up with a clear confirmation
              trail.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg">
                <Link href="/register">
                  Create your account
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/login">I already have an account</Link>
              </Button>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {highlights.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="flex size-4 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Check className="size-2.5" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-accent/60 blur-2xl"
            />
            <Card className="overflow-hidden border-border/80 shadow-sm">
              <CardHeader className="border-b border-border/70 pb-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      This month
                    </p>
                    <CardTitle className="mt-1 text-base">Flat balance</CardTitle>
                  </div>
                  <Badge variant="secondary" className="font-normal">
                    3 members
                  </Badge>
                </div>
              </CardHeader>
              <div className="space-y-5 p-6">
                <div className="space-y-3">
                  {[
                    { name: "Aman", amount: "₹2,400", note: "paid", width: "72%" },
                    { name: "Riya", amount: "₹1,200", note: "paid", width: "36%" },
                    { name: "Dev", amount: "₹0", note: "owes ₹1,200", width: "8%" },
                  ].map((row) => (
                    <div key={row.name} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3">
                      <span className="text-sm text-foreground">{row.name}</span>
                      <div className="h-2 rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-primary/80"
                          style={{ width: row.width }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {row.note === "paid" ? row.amount : row.note}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-border/80 bg-muted/30 p-4">
                  <p className="text-xs font-medium text-muted-foreground">Suggested transfer</p>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="rounded-md bg-background px-2 py-1 font-medium shadow-xs ring-1 ring-border/70">
                        Dev
                      </span>
                      <span className="text-muted-foreground">pays</span>
                      <span className="rounded-md bg-background px-2 py-1 font-medium shadow-xs ring-1 ring-border/70">
                        Aman
                      </span>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      ₹1,200
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-px flex-1 bg-border" />
                    <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground">
                      Confirm when paid
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        <section className="border-y border-border/80 bg-card/50">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-primary">How it works</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                A simple flow from bill to settled.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Everything stays visible to the flat, so nobody has to guess what they owe.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {steps.map((step, index) => (
                <div key={step.number} className="relative">
                  {index < steps.length - 1 ? (
                    <div
                      aria-hidden
                      className="absolute top-5 left-10 hidden h-px w-[calc(100%-1rem)] bg-border lg:block"
                    />
                  ) : null}
                  <div className="relative flex gap-4">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-background text-sm font-semibold text-primary shadow-xs">
                      {step.number}
                    </div>
                    <div className="pt-1">
                      <h3 className="text-base font-medium text-foreground">{step.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-primary">Why FlatMate</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                The essentials, handled cleanly.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-muted-foreground">
              Built for small flats that want clarity, not another complicated finance app.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} className="border-border/80 bg-card/70">
                <CardHeader className="space-y-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground ring-1 ring-primary/10">
                    <feature.icon className="size-5" aria-hidden />
                  </span>
                  <div className="space-y-1.5">
                    <CardTitle className="text-base">{feature.title}</CardTitle>
                    <CardDescription className="leading-6">
                      {feature.description}
                    </CardDescription>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 rounded-2xl border border-border/80 bg-card px-6 py-8 sm:flex-row sm:items-center sm:px-8">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                Ready to stop chasing receipts?
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Set up your flat in a couple of minutes and keep every split transparent.
              </p>
            </div>
            <Button asChild size="lg">
              <Link href="/register">
                Get started
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© 2026 FlatMate</span>
          <span>Shared expenses</span>
        </div>
      </footer>
    </div>
  );
}
