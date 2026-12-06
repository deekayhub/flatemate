"use client";

import { Trash2, TriangleAlert } from "lucide-react";
import { useActionState, useState } from "react";

import { FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Button } from "@/components/ui/button";
import { deleteExpense } from "@/lib/expenses/actions";
import { initialExpenseState } from "@/lib/expenses/types";

export function DeleteExpenseButton({
  roomId,
  expenseId,
  title,
}: {
  roomId: string;
  expenseId: string;
  title: string;
}) {
  const [state, formAction] = useActionState(
    deleteExpense,
    initialExpenseState,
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
          <Trash2 aria-hidden />
          Delete expense
        </Button>
        {state.status === "error" ? (
          <FormMessage status="error" message={state.message} />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
      <div className="flex gap-2.5">
        <TriangleAlert
          className="mt-0.5 size-4 shrink-0 text-destructive"
          aria-hidden
        />
        <div className="space-y-1">
          <p className="text-sm font-medium">Delete “{title}”?</p>
          <p className="text-xs leading-5 text-muted-foreground">
            The expense is removed from the list and from balances. It stays in
            the audit history and cannot be edited afterwards.
          </p>
        </div>
      </div>

      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="roomId" value={roomId} />
        <input type="hidden" name="expenseId" value={expenseId} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
        <SubmitButton
          pendingText="Deleting"
          variant="destructive"
          size="sm"
          className="w-auto"
        >
          Delete expense
        </SubmitButton>
      </form>

      {state.status === "error" ? (
        <FormMessage status="error" message={state.message} />
      ) : null}
    </div>
  );
}
