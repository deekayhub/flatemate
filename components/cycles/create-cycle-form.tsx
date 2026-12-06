"use client";

import { useActionState, useState } from "react";

import {
  FieldError,
  FormMessage,
  SubmitButton,
} from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createExpenseCycle } from "@/lib/cycles/actions";
import { initialCycleState } from "@/lib/cycles/types";

export function CreateCycleForm({
  roomId,
  defaultStartDate,
  defaultEndDate,
  suggestedName,
}: {
  roomId: string;
  defaultStartDate: string;
  defaultEndDate: string;
  suggestedName: string;
}) {
  const [state, formAction] = useActionState(
    createExpenseCycle,
    initialCycleState,
  );
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === "error" && !state.fieldErrors ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <input type="hidden" name="roomId" value={roomId} />

      <div className="space-y-2">
        <Label htmlFor="cycleName">Cycle name</Label>
        <Input
          id="cycleName"
          name="name"
          defaultValue={suggestedName}
          placeholder="January 2027"
          maxLength={60}
          aria-invalid={Boolean(state.fieldErrors?.name)}
          required
        />
        <FieldError>{state.fieldErrors?.name?.[0]}</FieldError>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="cycleStartDate">Starts</Label>
          <Input
            id="cycleStartDate"
            name="startDate"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.startDate)}
            required
          />
          <FieldError>{state.fieldErrors?.startDate?.[0]}</FieldError>
        </div>

        <div className="space-y-2">
          <Label htmlFor="cycleEndDate">Ends</Label>
          <Input
            id="cycleEndDate"
            name="endDate"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(event) => setEndDate(event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.endDate)}
            required
          />
          <FieldError>{state.fieldErrors?.endDate?.[0]}</FieldError>
        </div>
      </div>

      <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
        Only one cycle can be active at a time, and its dates cannot overlap a
        previous cycle. Expenses can only be dated inside the active cycle.
      </p>

      <SubmitButton pendingText="Creating cycle">Create cycle</SubmitButton>
    </form>
  );
}
