"use client";

import { useActionState, useState } from "react";

import { updatePassword } from "@/lib/auth/actions";
import { initialAuthState } from "@/lib/auth/types";
import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetPasswordForm() {
  const [state, formAction] = useActionState(updatePassword, initialAuthState);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message && !state.fieldErrors ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          required
        />
        <FieldError>{state.fieldErrors?.password?.[0]}</FieldError>
        <p className="text-xs text-muted-foreground">
          Use at least 8 characters with a letter and a number.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Confirm new password</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          required
        />
        <FieldError>{state.fieldErrors?.confirmPassword?.[0]}</FieldError>
      </div>

      <SubmitButton pendingText="Updating password">
        Update password
      </SubmitButton>

      <p className="text-xs text-muted-foreground">
        You will be signed out after the password changes.
      </p>
    </form>
  );
}
