"use client";

import { Check, X } from "lucide-react";
import { useActionState, useState } from "react";

import {
  FormMessage,
  SubmitButton,
} from "@/components/shared/form-parts";
import { Button } from "@/components/ui/button";
import {
  confirmSettlementPayment,
  rejectSettlementPayment,
} from "@/lib/settlements/actions";
import { initialSettlementState } from "@/lib/settlements/types";

type Mode = "idle" | "confirm" | "reject";

export function PaymentDecision({
  roomId,
  cycleId,
  paymentId,
  payerName,
  amountLabel,
}: {
  roomId: string;
  cycleId: string;
  paymentId: string;
  payerName: string;
  amountLabel: string;
}) {
  const [confirmState, confirmAction] = useActionState(
    confirmSettlementPayment,
    initialSettlementState,
  );
  const [rejectState, rejectAction] = useActionState(
    rejectSettlementPayment,
    initialSettlementState,
  );
  const [mode, setMode] = useState<Mode>("idle");
  const state = mode === "reject" ? rejectState : confirmState;

  if (mode === "idle") {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setMode("confirm")}
          >
            <Check aria-hidden />
            Confirm payment
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMode("reject")}
          >
            <X aria-hidden />
            Reject
          </Button>
        </div>
        {confirmState.status === "error" ? (
          <FormMessage status="error" message={confirmState.message} />
        ) : null}
        {rejectState.status === "error" ? (
          <FormMessage status="error" message={rejectState.message} />
        ) : null}
      </div>
    );
  }

  const confirming = mode === "confirm";

  return (
    <div
      className={
        confirming
          ? "space-y-3 rounded-lg border border-success/25 bg-success/5 p-3"
          : "space-y-3 rounded-lg border border-destructive/25 bg-destructive/5 p-3"
      }
    >
      <p className="text-sm font-medium">
        {confirming
          ? `Confirm ${payerName} paid ${amountLabel}?`
          : `Reject ${payerName}’s payment of ${amountLabel}?`}
      </p>
      <p className="text-xs leading-5 text-muted-foreground">
        {confirming
          ? "The payment is applied to balances exactly once. The payer cannot change it afterwards."
          : "The payment stays in history and balances are unchanged. The payer can record a new payment."}
      </p>

      <form
        action={confirming ? confirmAction : rejectAction}
        className="flex flex-wrap items-center gap-2"
      >
        <input type="hidden" name="roomId" value={roomId} />
        <input type="hidden" name="cycleId" value={cycleId} />
        <input type="hidden" name="paymentId" value={paymentId} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setMode("idle")}
        >
          Cancel
        </Button>
        <SubmitButton
          pendingText={confirming ? "Confirming" : "Rejecting"}
          variant={confirming ? "default" : "destructive"}
          size="sm"
          className="w-auto"
        >
          {confirming ? "Confirm payment" : "Reject payment"}
        </SubmitButton>
      </form>

      {state.status === "error" ? (
        <FormMessage status="error" message={state.message} />
      ) : null}
    </div>
  );
}
