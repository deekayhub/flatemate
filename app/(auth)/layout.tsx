import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/shared/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
      <Link href="/" aria-label="FlatMate home">
        <Logo />
      </Link>

      <div className="w-full max-w-[400px]">{children}</div>

      <p className="text-xs text-muted-foreground">
        Shared expenses, settled simply.
      </p>
    </div>
  );
}
