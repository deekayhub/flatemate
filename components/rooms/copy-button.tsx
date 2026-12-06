"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function CopyButton({
  value,
  label = "Copy link",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copy}
      className={className}
    >
      {copied ? (
        <Check className="text-success" aria-hidden />
      ) : (
        <Copy aria-hidden />
      )}
      {copied ? "Copied" : label}
      <span className="sr-only" aria-live="polite">
        {copied ? "Invitation link copied to clipboard" : ""}
      </span>
    </Button>
  );
}
