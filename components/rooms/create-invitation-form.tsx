"use client";

import { useActionState } from "react";

import { CopyButton } from "@/components/rooms/copy-button";
import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { createInvitation } from "@/lib/rooms/actions";
import { initialRoomState } from "@/lib/rooms/types";

export function CreateInvitationForm({
  roomId,
  canInvite,
  isFull,
}: {
  roomId: string;
  canInvite: boolean;
  isFull: boolean;
}) {
  const [state, formAction] = useActionState(
    createInvitation,
    initialRoomState,
  );

  if (!canInvite) {
    return (
      <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        {isFull
          ? "This room is full. Remove a member or create a new room before inviting more people."
          : "Only the room owner can create invitation links."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {state.status === "error" ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <form action={formAction}>
        <input type="hidden" name="roomId" value={roomId} />
        <SubmitButton pendingText="Generating link">
          {state.invitation ? "Generate another link" : "Generate invite link"}
        </SubmitButton>
      </form>

      <FieldError>{state.fieldErrors?.roomId?.[0]}</FieldError>

      {state.invitation ? (
        <div className="space-y-3 rounded-lg border border-success/25 bg-success/5 p-3">
          <p className="text-sm font-medium text-success">
            Invitation link ready
          </p>

          <div className="flex gap-2">
            <Input
              readOnly
              value={state.invitation.url}
              aria-label="Invitation link"
              onFocus={(event) => event.currentTarget.select()}
            />
            <CopyButton value={state.invitation.url} />
          </div>

          <p className="text-xs text-muted-foreground">
            Expires {formatDateTime(state.invitation.expiresAt)}. Only the
            token hash is stored, so copy the link now — it cannot be shown
            again after you leave this page.
          </p>
        </div>
      ) : null}
    </div>
  );
}
