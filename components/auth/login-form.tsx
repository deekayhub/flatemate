"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { signIn } from "@/lib/auth/actions";
import { initialAuthState } from "@/lib/auth/types";
import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({
  next,
  notice,
  error,
}: {
  next: string;
  notice?: string;
  error?: string;
}) {
  const [state, formAction] = useActionState(signIn, initialAuthState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />

      {notice ? <FormMessage status="success" message={notice} /> : null}
      {error ? <FormMessage status="error" message={error} /> : null}
      {state.status === "error" && !state.fieldErrors ? (
        <FormMessage status="error" message={state.message} />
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

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          required
        />
        <FieldError>{state.fieldErrors?.password?.[0]}</FieldError>
      </div>

      <SubmitButton pendingText="Signing in">Sign in</SubmitButton>
    </form>
  );
}
