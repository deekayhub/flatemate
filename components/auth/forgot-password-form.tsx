"use client";

import { useActionState, useState } from "react";

import { requestPasswordReset } from "@/lib/auth/actions";
import { initialAuthState } from "@/lib/auth/types";
import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(
    requestPasswordReset,
    initialAuthState,
  );
  const [email, setEmail] = useState("");

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message ? (
        <FormMessage
          status={state.status === "success" ? "success" : "error"}
          message={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.email)}
          required
        />
        <FieldError>{state.fieldErrors?.email?.[0]}</FieldError>
      </div>

      <SubmitButton pendingText="Sending link">Send reset link</SubmitButton>
    </form>
  );
}
