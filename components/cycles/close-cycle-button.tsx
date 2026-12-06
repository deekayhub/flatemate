"use client";

import { Lock, TriangleAlert } from "lucide-react";
import { useActionState, useState } from "react";

import { FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Button } from "@/components/ui/button";
import { closeExpenseCycle } from "@/lib/cycles/actions";
import { initialCycleState } from "@/lib/cycles/types";

export function CloseCycleButton({
  roomId,
  cycleId,
  cycleName,
}: {
  roomId: string;
  cycleId: string;
  cycleName: string;
}) {
  const [state, formAction] = useActionState(
    closeExpenseCycle,
    initialCycleState,
  );
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setConfirming(true)}
        >
          <Lock aria-hidden />
          Close current cycle
        </Button>
        {state.status === "error" ? (
          <FormMessage status="error" message={state.message} />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-3">
      <div className="flex gap-2.5">
        <TriangleAlert
          className="mt-0.5 size-4 shrink-0 text-warning"
          aria-hidden
        />
        <div className="space-y-1">
          <p className="text-sm font-medium">Close “{cycleName}”?</p>
          <p className="text-xs leading-5 text-muted-foreground">
            The cycle becomes read-only: its expenses can no longer be added or
            edited. All expenses and settlement history stay available in the
            cycle list.
          </p>
        </div>
      </div>

      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="roomId" value={roomId} />
        <input type="hidden" name="cycleId" value={cycleId} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
        <SubmitButton
          pendingText="Closing cycle"
          variant="destructive"
          size="sm"
          className="w-auto"
        >
          Close cycle
        </SubmitButton>
      </form>

      {state.status === "error" ? (
        <FormMessage status="error" message={state.message} />
      ) : null}
    </div>
  );
}
