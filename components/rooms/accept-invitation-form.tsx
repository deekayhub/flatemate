"use client";

import { useActionState } from "react";

import { FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { acceptInvitation } from "@/lib/rooms/actions";
import { initialRoomState } from "@/lib/rooms/types";

export function AcceptInvitationForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(
    acceptInvitation,
    initialRoomState,
  );

  return (
    <form action={formAction} className="space-y-3" noValidate>
      {state.status === "error" ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <input type="hidden" name="token" value={token} />

      <SubmitButton pendingText="Joining room">Join room</SubmitButton>

      <p className="text-center text-xs text-muted-foreground">
        You will become an active member and see the room&apos;s shared
        expenses.
      </p>
    </form>
  );
}
