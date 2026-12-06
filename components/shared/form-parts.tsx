"use client";

import { Loader2 } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;

  return (
    <p className="text-xs text-destructive" role="alert">
      {children}
    </p>
  );
}

function FormMessage({
  status,
  message,
}: {
  status: "error" | "success";
  message?: string;
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={cn(
        "rounded-lg border px-3 py-2.5 text-sm",
        status === "error"
          ? "border-destructive/25 bg-destructive/5 text-destructive"
          : "border-success/25 bg-success/5 text-success",
      )}
    >
      {message}
    </div>
  );
}

function SubmitButton({
  children,
  pendingText,
  className,
  disabled,
  ...props
}: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      className={cn("w-full", className)}
      disabled={pending || disabled}
      {...props}
    >
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {pendingText ?? "Please wait"}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export { FieldError, FormMessage, SubmitButton };
