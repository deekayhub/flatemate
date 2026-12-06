"use client";

import { useActionState, useState } from "react";

import { signUp } from "@/lib/auth/actions";
import { initialAuthState } from "@/lib/auth/types";
import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RegisterForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(signUp, initialAuthState);
  const [values, setValues] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  function update(field: keyof typeof values) {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.message &&
      !(state.status === "error" && state.fieldErrors) ? (
        <FormMessage
          status={state.status === "success" ? "success" : "error"}
          message={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="fullName">Full name</Label>
        <Input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          placeholder="Rahul Sharma"
          value={values.fullName}
          onChange={update("fullName")}
          aria-invalid={Boolean(state.fieldErrors?.fullName)}
          required
        />
        <FieldError>{state.fieldErrors?.fullName?.[0]}</FieldError>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          onChange={update("email")}
          aria-invalid={Boolean(state.fieldErrors?.email)}
          required
        />
        <FieldError>{state.fieldErrors?.email?.[0]}</FieldError>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={values.password}
          onChange={update("password")}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          required
        />
        <FieldError>{state.fieldErrors?.password?.[0]}</FieldError>
        <p className="text-xs text-muted-foreground">
          Use at least 8 characters with a letter and a number.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={values.confirmPassword}
          onChange={update("confirmPassword")}
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          required
        />
        <FieldError>{state.fieldErrors?.confirmPassword?.[0]}</FieldError>
      </div>

      <SubmitButton pendingText="Creating account">Create account</SubmitButton>

      <p className="text-xs leading-5 text-muted-foreground">
        Ask your flatmate for an invite link after creating your account. Only
        members of your room can see its expenses.
      </p>
    </form>
  );
}
