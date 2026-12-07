"use client";

import { ShieldCheck } from "lucide-react";
import { useActionState } from "react";

import {
  FieldError,
  FormMessage,
  SubmitButton,
} from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/lib/settings/actions";
import { initialSettingsState } from "@/lib/settings/types";

export function PasswordForm() {
  const [state, formAction] = useActionState(
    changePassword,
    initialSettingsState,
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message && !state.fieldErrors ? (
        <FormMessage
          status={state.status === "success" ? "success" : "error"}
          message={state.message}
        />
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">Current password</Label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(state.fieldErrors?.currentPassword)}
          required
        />
        <FieldError>{state.fieldErrors?.currentPassword?.[0]}</FieldError>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            aria-invalid={Boolean(state.fieldErrors?.newPassword)}
            required
          />
          <FieldError>{state.fieldErrors?.newPassword?.[0]}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
            required
          />
          <FieldError>{state.fieldErrors?.confirmPassword?.[0]}</FieldError>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Use at least 8 characters with a letter and a number.
      </p>

      <label className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
        <input
          type="checkbox"
          name="signOutOthers"
          defaultChecked
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
        <span className="space-y-0.5">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <ShieldCheck
              className="size-4 text-muted-foreground"
              aria-hidden
            />
            Sign out other devices
          </span>
          <span className="block text-xs text-muted-foreground">
            Keep this session active and revoke every other device signed in to
            your account.
          </span>
        </span>
      </label>

      <div className="flex justify-end">
        <SubmitButton pendingText="Updating password" className="w-auto">
          Update password
        </SubmitButton>
      </div>
    </form>
  );
}
