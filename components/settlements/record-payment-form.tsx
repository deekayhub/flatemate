"use client";

import { HandCoins } from "lucide-react";
import { useActionState, useState } from "react";

import {
  FieldError,
  FormMessage,
  SubmitButton,
} from "@/components/shared/form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatAmount, paiseToAmount } from "@/lib/money";
import { submitSettlementPayment } from "@/lib/settlements/actions";
import { initialSettlementState } from "@/lib/settlements/types";

export function RecordPaymentForm({
  roomId,
  cycleId,
  toUserId,
  receiverName,
  availablePaise,
  defaultPaymentDate,
}: {
  roomId: string;
  cycleId: string;
  toUserId: string;
  receiverName: string;
  availablePaise: number;
  defaultPaymentDate: string;
}) {
  const [state, formAction] = useActionState(
    submitSettlementPayment,
    initialSettlementState,
  );
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <div className="space-y-2">
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          <HandCoins aria-hidden />
          Record payment
        </Button>
        {state.status === "error" ? (
          <FormMessage status="error" message={state.message} />
        ) : null}
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="w-full space-y-3 rounded-xl border border-border bg-muted/30 p-3"
      noValidate
    >
      <input type="hidden" name="roomId" value={roomId} />
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="toUserId" value={toUserId} />

      {state.status === "success" ? (
        <FormMessage status="success" message={state.message} />
      ) : null}
      {state.status === "error" && !state.fieldErrors ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`paymentAmount-${toUserId}`}>
            Amount paid to {receiverName}
          </Label>
          <Input
            id={`paymentAmount-${toUserId}`}
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={paiseToAmount(availablePaise)}
            aria-invalid={Boolean(state.fieldErrors?.amount)}
            required
          />
          <p className="text-xs text-muted-foreground">
            {formatAmount(paiseToAmount(availablePaise))} available. Partial
            payments are allowed.
          </p>
          <FieldError>{state.fieldErrors?.amount?.[0]}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`paymentDate-${toUserId}`}>Payment date</Label>
          <Input
            id={`paymentDate-${toUserId}`}
            name="paymentDate"
            type="date"
            defaultValue={defaultPaymentDate}
            max={defaultPaymentDate}
            aria-invalid={Boolean(state.fieldErrors?.paymentDate)}
            required
          />
          <FieldError>{state.fieldErrors?.paymentDate?.[0]}</FieldError>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`paymentNote-${toUserId}`}>
          Note or reference (optional)
        </Label>
        <Textarea
          id={`paymentNote-${toUserId}`}
          name="note"
          rows={2}
          maxLength={300}
          placeholder="UPI reference, cash, bank transfer…"
          aria-invalid={Boolean(state.fieldErrors?.note)}
        />
        <FieldError>{state.fieldErrors?.note?.[0]}</FieldError>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Submitting does not change balances. {receiverName} confirms the payment
        before it is applied.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
        <SubmitButton
          pendingText="Submitting"
          size="sm"
          className="w-auto"
        >
          Submit for confirmation
        </SubmitButton>
      </div>
    </form>
  );
}
