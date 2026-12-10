"use client";

import { useActionState, useEffect, useState } from "react";

import { updatePassword } from "@/lib/auth/actions";
import { initialAuthState } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/client";
import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetPasswordForm() {
  const [state, formAction] = useActionState(updatePassword, initialAuthState);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const syncSession = async () => {
      const hash = window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : window.location.hash;
      const params = new URLSearchParams(hash);
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const type = params.get("type");

      if (accessToken && refreshToken && type === "recovery") {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (!error) {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search,
          );
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      setHasSession(Boolean(user));
      setReady(true);
    };

    void syncSession();
  }, []);

  if (!ready) {
    return (
      <p className="text-sm text-muted-foreground">Checking your reset link…</p>
    );
  }

  if (hasSession === false) {
    return (
      <FormMessage
        status="error"
        message="This password reset link is invalid or has expired. Request a new one."
      />
    );
  }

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
