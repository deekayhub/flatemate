import {
  ArrowRight,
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

export default function LandingPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border">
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
        <section className="mx-auto w-full max-w-3xl px-4 pt-20 pb-16 text-center sm:px-6 lg:px-8">
          <Badge variant="outline" className="mb-5">
            <ShieldCheck aria-hidden />
            Private to your flat
          </Badge>

          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Shared expenses, without the spreadsheet.
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            FlatMate keeps rent, groceries and bills fair for your flat. Track
            who paid, who owes what, and settle up with a clear confirmation
            trail.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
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

          <p className="mt-4 text-xs text-muted-foreground">
            Built for 3–4 flatmates. No payment gateway, no hidden maths.
          </p>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardHeader>
                  <span className="mb-3 flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <feature.icon className="size-5" aria-hidden />
                  </span>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription className="leading-6">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-t border-border bg-card">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div>
              <h2 className="text-lg font-semibold">
                Ready to stop chasing receipts?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Set up your flat in a couple of minutes.
              </p>
            </div>
            <Button asChild>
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
          <span>© FlatMate</span>
          <span>Shared expenses · Built with Next.js and Supabase</span>
        </div>
      </footer>
    </div>
  );
}
