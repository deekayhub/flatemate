"use client";

import { useActionState, useState } from "react";

import { FieldError, FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { addDaysIsoDate, todayIsoDate } from "@/lib/format";
import { createRoom } from "@/lib/rooms/actions";
import { initialRoomState } from "@/lib/rooms/types";

export function CreateRoomForm() {
  const [state, formAction] = useActionState(createRoom, initialRoomState);
  const [startDate, setStartDate] = useState(todayIsoDate);
  const [endDate, setEndDate] = useState(() =>
    addDaysIsoDate(todayIsoDate(), 30),
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.status === "error" && !state.fieldErrors ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="name">Room name</Label>
        <Input
          id="name"
          name="name"
          placeholder="Flat 202, Koramangala"
          maxLength={80}
          aria-invalid={Boolean(state.fieldErrors?.name)}
          required
        />
        <FieldError>{state.fieldErrors?.name?.[0]}</FieldError>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">
          Description{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="description"
          name="description"
          placeholder="Third floor, near the metro station"
          maxLength={500}
          aria-invalid={Boolean(state.fieldErrors?.description)}
        />
        <FieldError>{state.fieldErrors?.description?.[0]}</FieldError>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="maxMembers">Maximum members</Label>
          <NativeSelect
            id="maxMembers"
            name="maxMembers"
            defaultValue="4"
            aria-invalid={Boolean(state.fieldErrors?.maxMembers)}
          >
            {Array.from({ length: 19 }, (_, index) => index + 2).map(
              (count) => (
                <option key={count} value={count}>
                  {count} members
                </option>
              ),
            )}
          </NativeSelect>
          <FieldError>{state.fieldErrors?.maxMembers?.[0]}</FieldError>
        </div>

        <div className="space-y-2">
          <Label htmlFor="cycleName">
            First cycle name{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="cycleName"
            name="cycleName"
            placeholder="December 2026"
            maxLength={60}
            aria-invalid={Boolean(state.fieldErrors?.cycleName)}
          />
          <FieldError>{state.fieldErrors?.cycleName?.[0]}</FieldError>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startDate">Cycle starts</Label>
          <Input
            id="startDate"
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
          <Label htmlFor="endDate">Cycle ends</Label>
          <Input
            id="endDate"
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

      <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
        You become the room owner. The first expense cycle is created at the
        same time, and you can close or replace it once cycles are available.
      </div>

      <SubmitButton pendingText="Creating room">Create room</SubmitButton>
    </form>
  );
}
