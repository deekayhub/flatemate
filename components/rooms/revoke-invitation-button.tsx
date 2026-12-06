"use client";

import { useActionState } from "react";

import { FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { revokeInvitation } from "@/lib/rooms/actions";
import { initialRoomState } from "@/lib/rooms/types";

export function RevokeInvitationButton({
  invitationId,
  roomId,
}: {
  invitationId: string;
  roomId: string;
}) {
  const [state, formAction] = useActionState(
    revokeInvitation,
    initialRoomState,
  );

  return (
    <div className="flex flex-col items-end gap-1">
      <form action={formAction}>
        <input type="hidden" name="invitationId" value={invitationId} />
        <input type="hidden" name="roomId" value={roomId} />
        <SubmitButton
          pendingText="Revoking"
          variant="ghost"
          size="sm"
          className="w-auto text-muted-foreground"
        >
          Revoke
        </SubmitButton>
      </form>
      {state.status === "error" ? (
        <FormMessage status="error" message={state.message} />
      ) : null}
    </div>
  );
}
