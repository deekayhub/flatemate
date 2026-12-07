"use client";

import { UserRound } from "lucide-react";
import { useActionState, useState } from "react";

import {
  FieldError,
  FormMessage,
  SubmitButton,
} from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfile } from "@/lib/settings/actions";
import { initialSettingsState } from "@/lib/settings/types";

export function ProfileForm({
  initialName,
  email,
}: {
  initialName: string;
  email: string;
}) {
  const [state, formAction] = useActionState(
    updateProfile,
    initialSettingsState,
  );
  const [name, setName] = useState(initialName);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <div className="space-y-1">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <UserRound className="size-4 text-muted-foreground" aria-hidden />
          Display name
        </p>
        <p className="text-xs text-muted-foreground">
          This is how your name appears to flatmates in rooms, expenses and
          settlements.
        </p>
      </div>

      {state.message && !state.fieldErrors ? (
        <FormMessage
          status={state.status === "success" ? "success" : "error"}
          message={state.message}
        />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            name="fullName"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.fullName)}
            required
          />
          <FieldError>{state.fieldErrors?.fullName?.[0]}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settingsEmail">Email</Label>
          <Input
            id="settingsEmail"
            type="email"
            value={email}
            readOnly
            disabled
            className="bg-muted/50"
          />
          <p className="text-xs text-muted-foreground">
            Your sign-in email is managed by authentication and cannot be
            edited here.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <SubmitButton
          pendingText="Saving"
          className="w-auto"
          variant="default"
        >
          Save profile
        </SubmitButton>
      </div>
    </form>
  );
}
