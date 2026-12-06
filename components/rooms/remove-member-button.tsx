"use client";

import { Loader2, UserMinus } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { deactivateMember } from "@/lib/rooms/actions";
import { initialRoomState } from "@/lib/rooms/types";

function ConfirmButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="destructive"
      size="sm"
      disabled={pending}
      className="w-auto"
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : (
        <UserMinus aria-hidden />
      )}
      {pending ? "Removing" : "Confirm remove"}
    </Button>
  );
}

export function RemoveMemberButton({
  roomId,
  memberId,
}: {
  roomId: string;
  memberId: string;
}) {
  const [state, formAction] = useActionState(
    deactivateMember,
    initialRoomState,
  );
  const [confirming, setConfirming] = useState(false);

  if (state.status === "success") {
    return (
      <span className="text-xs font-medium text-muted-foreground">
        Removed
      </span>
    );
  }

  if (!confirming) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={() => setConfirming(true)}
        >
          <UserMinus aria-hidden />
          Remove
        </Button>
        {state.status === "error" ? (
          <p className="max-w-52 text-right text-xs text-destructive">
            {state.message}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <p className="max-w-56 text-right text-xs text-muted-foreground">
        Their past expenses and settlements stay in the room history.
      </p>
      <form action={formAction} className="flex items-center gap-2">
        <input type="hidden" name="roomId" value={roomId} />
        <input type="hidden" name="memberId" value={memberId} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
        <ConfirmButton />
      </form>
      {state.status === "error" ? (
        <p className="max-w-56 text-right text-xs text-destructive">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
