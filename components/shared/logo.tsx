import { Home } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

function Logo({
  showWordmark = true,
  className,
  ...props
}: ComponentProps<"span"> & { showWordmark?: boolean }) {
  return (
    <span
      className={cn("inline-flex items-center gap-2.5", className)}
      {...props}
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Home className="size-4" aria-hidden />
      </span>
      {showWordmark ? (
        <span className="text-base font-semibold tracking-tight">FlatMate</span>
      ) : null}
    </span>
  );
}

export { Logo };
