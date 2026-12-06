"use client";

import { Equal, SlidersHorizontal } from "lucide-react";
import { useActionState, useState, type ReactNode } from "react";

import {
  FieldError,
  FormMessage,
  SubmitButton,
} from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { createExpense, updateExpense } from "@/lib/expenses/actions";
import { initialExpenseState } from "@/lib/expenses/types";
import {
  formatAmount,
  paiseToAmount,
  parsePaise,
  splitEqually,
} from "@/lib/money";
import { cn, getInitials } from "@/lib/utils";
import type { SplitType } from "@/types/database";

export type ExpenseFormMember = {
  id: string;
  name: string;
};

export type ExpenseFormCategory = {
  id: string;
  name: string;
};

export type ExpenseFormDefaults = {
  title: string;
  amount: string;
  categoryId: string;
  paidBy: string;
  expenseDate: string;
  splitType: SplitType;
  description: string;
  participants: Record<string, string>;
};

export function ExpenseForm({
  mode,
  roomId,
  expenseId,
  cycle,
  members,
  categories,
  currentUserId,
  defaults,
}: {
  mode: "create" | "edit";
  roomId: string;
  expenseId?: string;
  cycle: { name: string; startDate: string; endDate: string };
  members: ExpenseFormMember[];
  categories: ExpenseFormCategory[];
  currentUserId: string;
  defaults: ExpenseFormDefaults;
}) {
  const action = mode === "create" ? createExpense : updateExpense;
  const [state, formAction] = useActionState(action, initialExpenseState);

  const [title, setTitle] = useState(defaults.title);
  const [amount, setAmount] = useState(defaults.amount);
  const [paidBy, setPaidBy] = useState(defaults.paidBy);
  const [expenseDate, setExpenseDate] = useState(defaults.expenseDate);
  const [splitType, setSplitType] = useState<SplitType>(defaults.splitType);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    members
      .map((member) => member.id)
      .filter((id) => id in defaults.participants),
  );
  const [shares, setShares] = useState<Record<string, string>>(
    defaults.participants,
  );

  const parsedAmount = parsePaise(amount);
  const amountPaise = parsedAmount ?? 0;
  const amountValid = parsedAmount !== null && parsedAmount > 0;
  const equalShares = splitEqually(amountPaise, selectedIds);
  const equalByUser = new Map(
    equalShares.map((share) => [share.userId, share.sharePaise]),
  );

  const customTotalPaise = selectedIds.reduce(
    (total, id) => total + (parsePaise(shares[id] ?? "") ?? 0),
    0,
  );
  const customComplete = selectedIds.every(
    (id) => parsePaise(shares[id] ?? "") !== null,
  );
  const remainingPaise = amountPaise - customTotalPaise;
  const customValid =
    amountPaise > 0 &&
    selectedIds.length > 0 &&
    customComplete &&
    remainingPaise === 0;

  function chooseSplitType(next: SplitType) {
    if (next === "custom" && splitType !== "custom") {
      const seeded = splitEqually(amountPaise, selectedIds);

      setShares((previous) => {
        const updated = { ...previous };

        for (const share of seeded) {
          if (!updated[share.userId]) {
            updated[share.userId] = paiseToAmount(share.sharePaise);
          }
        }

        return updated;
      });
    }

    setSplitType(next);
  }

  function toggleParticipant(userId: string) {
    setSelectedIds((previous) =>
      previous.includes(userId)
        ? previous.filter((id) => id !== userId)
        : [...previous, userId],
    );

    if (splitType === "custom") {
      setShares((previous) =>
        previous[userId] !== undefined
          ? previous
          : { ...previous, [userId]: "0.00" },
      );
    }
  }

  const submitDisabled =
    !amountValid ||
    selectedIds.length === 0 ||
    (splitType === "custom" && !customValid);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.status === "error" && !state.fieldErrors ? (
        <FormMessage status="error" message={state.message} />
      ) : null}

      <input type="hidden" name="roomId" value={roomId} />
      {mode === "edit" && expenseId ? (
        <input type="hidden" name="expenseId" value={expenseId} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="expenseTitle">Expense title</Label>
          <Input
            id="expenseTitle"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Weekly groceries"
            maxLength={120}
            aria-invalid={Boolean(state.fieldErrors?.title)}
            required
          />
          <FieldError>{state.fieldErrors?.title?.[0]}</FieldError>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expenseAmount">Amount (₹)</Label>
          <Input
            id="expenseAmount"
            name="amount"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={Boolean(state.fieldErrors?.amount)}
            required
          />
          <FieldError>
            {state.fieldErrors?.amount?.[0] ??
              (amount.trim() && !amountValid
                ? "Enter a positive amount with at most two decimal places."
                : undefined)}
          </FieldError>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expenseCategory">Category</Label>
          <NativeSelect
            id="expenseCategory"
            name="categoryId"
            defaultValue={defaults.categoryId}
            aria-invalid={Boolean(state.fieldErrors?.categoryId)}
            required
          >
            <option value="" disabled>
              Choose a category
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
          <FieldError>{state.fieldErrors?.categoryId?.[0]}</FieldError>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expenseDate">Expense date</Label>
          <Input
            id="expenseDate"
            name="expenseDate"
            type="date"
            value={expenseDate}
            min={cycle.startDate}
            max={cycle.endDate}
            onChange={(event) => setExpenseDate(event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.expenseDate)}
            required
          />
          <p className="text-xs text-muted-foreground">
            Inside {cycle.name} ({cycle.startDate} to {cycle.endDate}).
          </p>
          <FieldError>{state.fieldErrors?.expenseDate?.[0]}</FieldError>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expensePayer">Paid by</Label>
          <NativeSelect
            id="expensePayer"
            name="paidBy"
            value={paidBy}
            onChange={(event) => setPaidBy(event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.paidBy)}
            required
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
                {member.id === currentUserId ? " (you)" : ""}
              </option>
            ))}
          </NativeSelect>
          <FieldError>{state.fieldErrors?.paidBy?.[0]}</FieldError>
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Split type</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <SplitTypeOption
            value="equal"
            checked={splitType === "equal"}
            onSelect={chooseSplitType}
            icon={<Equal className="size-4" aria-hidden />}
            title="Split equally"
            description="Divide the amount evenly. Rounding paise are distributed automatically."
          />
          <SplitTypeOption
            value="custom"
            checked={splitType === "custom"}
            onSelect={chooseSplitType}
            icon={<SlidersHorizontal className="size-4" aria-hidden />}
            title="Custom amounts"
            description="Set exactly what each selected member owes."
          />
        </div>
        <FieldError>{state.fieldErrors?.splitType?.[0]}</FieldError>
      </fieldset>

      <fieldset className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <legend className="text-sm font-medium">Split between</legend>
          <span className="text-xs text-muted-foreground">
            {selectedIds.length} selected
          </span>
        </div>

        <div className="divide-y divide-border rounded-xl border border-border">
          {members.map((member) => {
            const selected = selectedIds.includes(member.id);
            const equalPaise = equalByUser.get(member.id) ?? 0;
            const shareValue = shares[member.id] ?? "";
            const sharePaise = parsePaise(shareValue);

            return (
              <div
                key={member.id}
                className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    name="participant"
                    value={member.id}
                    checked={selected}
                    onChange={() => toggleParticipant(member.id)}
                    className="size-4 shrink-0 rounded border-input accent-primary"
                  />
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
                    {getInitials(member.name)}
                  </span>
                  <span className="min-w-0 text-sm font-medium">
                    <span className="truncate">{member.name}</span>
                    {member.id === currentUserId ? (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        (you)
                      </span>
                    ) : null}
                  </span>
                </label>

                {splitType === "equal" ? (
                  <span className="pl-11 text-sm tabular-nums sm:pl-0">
                    {selected ? (
                      <span className="font-medium">
                        {formatAmount(paiseToAmount(equalPaise))}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Not included</span>
                    )}
                  </span>
                ) : selected ? (
                  <div className="pl-11 sm:pl-0">
                    <Input
                      aria-label={`Share for ${member.name}`}
                      name={`share_${member.id}`}
                      value={shareValue}
                      onChange={(event) =>
                        setShares((previous) => ({
                          ...previous,
                          [member.id]: event.target.value,
                        }))
                      }
                      inputMode="decimal"
                      placeholder="0.00"
                      className="h-8 w-28 text-right tabular-nums"
                      aria-invalid={sharePaise === null}
                    />
                  </div>
                ) : (
                  <span className="pl-11 text-sm text-muted-foreground sm:pl-0">
                    Not included
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <FieldError>{state.fieldErrors?.participantIds?.[0]}</FieldError>

        {splitType === "equal" ? (
          <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
            Shares are calculated in paise. When the amount does not divide
            evenly, the remaining paise are assigned one at a time in member
            order, so the shares always add up exactly.
          </p>
        ) : (
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm",
              remainingPaise === 0
                ? "border-success/25 bg-success/5 text-success"
                : "border-warning/30 bg-warning/5 text-warning",
            )}
            role="status"
          >
            <span>
              Allocated {formatAmount(paiseToAmount(customTotalPaise))} of{" "}
              {formatAmount(paiseToAmount(amountPaise))}
            </span>
            <span className="font-medium">
              {remainingPaise === 0
                ? "Fully allocated"
                : `${formatAmount(paiseToAmount(Math.abs(remainingPaise)))} ${
                    remainingPaise > 0 ? "remaining" : "over"
                  }`}
            </span>
          </div>
        )}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="expenseDescription">
          Description{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="expenseDescription"
          name="description"
          defaultValue={defaults.description}
          placeholder="What was this for?"
          maxLength={500}
          aria-invalid={Boolean(state.fieldErrors?.description)}
        />
        <FieldError>{state.fieldErrors?.description?.[0]}</FieldError>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Summary
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatAmount(paiseToAmount(amountPaise))}
          </p>
          <p className="text-xs text-muted-foreground">
            {splitType === "equal" ? "Equal split" : "Custom split"} ·{" "}
            {selectedIds.length} member{selectedIds.length === 1 ? "" : "s"}
          </p>
        </div>

        <SubmitButton
          pendingText={mode === "create" ? "Adding expense" : "Saving changes"}
          disabled={submitDisabled}
          className="w-auto"
        >
          {mode === "create" ? "Add expense" : "Save changes"}
        </SubmitButton>
      </div>
    </form>
  );
}

function SplitTypeOption({
  value,
  checked,
  onSelect,
  icon,
  title,
  description,
}: {
  value: SplitType;
  checked: boolean;
  onSelect: (value: SplitType) => void;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors",
        checked
          ? "border-primary/40 bg-primary/5"
          : "border-border hover:bg-muted/50",
      )}
    >
      <input
        type="radio"
        name="splitType"
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        className="sr-only"
      />
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          checked
            ? "bg-primary/10 text-success"
            : "bg-muted text-muted-foreground",
        )}
      >
        {icon}
      </span>
      <span className="space-y-0.5">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs leading-5 text-muted-foreground">
          {description}
        </span>
      </span>
    </label>
  );
}
