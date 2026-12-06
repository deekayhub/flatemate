"use server";

import { revalidatePath } from "next/cache";

import {
  isMissingSchema,
  NOT_CONFIGURED_MESSAGE,
  SCHEMA_NOT_READY_MESSAGE,
  toFieldErrors,
} from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth/dal";
import { paiseToAmount, parsePaise } from "@/lib/money";
import {
  settlementDecisionSchema,
  submitSettlementSchema,
} from "@/lib/validations/settlement";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SettlementActionState } from "@/lib/settlements/types";

const SESSION_EXPIRED_MESSAGE =
  "Your session expired. Sign in again and retry.";

function friendlySettlementError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) return SCHEMA_NOT_READY_MESSAGE;
  if (normalized.includes("not authenticated")) return SESSION_EXPIRED_MESSAGE;
  if (normalized.includes("only the intended payer")) {
    return "Only the person who owes this amount can record the payment.";
  }
  if (normalized.includes("only the intended receiver")) {
    return "Only the person receiving this payment can confirm or reject it.";
  }
  if (normalized.includes("confirmed payments cannot be rejected")) {
    return "This payment is already confirmed and cannot be rejected.";
  }
  if (normalized.includes("already rejected")) {
    return "This payment was already rejected. Record a new payment instead.";
  }
  if (normalized.includes("already complete")) {
    return "This settlement is already complete.";
  }
  if (normalized.includes("would overpay")) {
    return "This payment would overpay the outstanding balance. Refresh and try a smaller amount.";
  }
  if (normalized.includes("exceeds the suggested")) {
    return "This payment exceeds what is still outstanding for this transfer.";
  }
  if (normalized.includes("awaiting confirmation")) {
    return "This transfer already has a payment awaiting confirmation.";
  }
  if (normalized.includes("remaining settlement amount")) {
    return "This amount is more than what is still outstanding for this transfer.";
  }
  if (normalized.includes("duplicate key")) {
    return "A payment for this transfer was just recorded. Refresh to see the latest state.";
  }
  if (normalized.includes("nothing left to settle")) {
    return "There is nothing left to settle for this transfer.";
  }
  if (normalized.includes("no longer owes")) {
    return "The payer no longer owes anything in this cycle.";
  }
  if (normalized.includes("no longer owed")) {
    return "You are no longer owed anything in this cycle.";
  }
  if (normalized.includes("do not owe anything")) {
    return "You do not owe anything in this cycle.";
  }
  if (normalized.includes("not owed anything")) {
    return "That member is not owed anything in this cycle.";
  }
  if (normalized.includes("cannot exceed the outstanding balance")) {
    return "The amount cannot exceed the outstanding balance.";
  }
  if (normalized.includes("two different members")) {
    return "Choose two different members.";
  }
  if (normalized.includes("payment date")) {
    return "Choose a payment date that is not in the future.";
  }
  if (normalized.includes("note")) {
    return "Payment note must be 300 characters or fewer.";
  }
  if (normalized.includes("receiver must be")) {
    return "The receiver must be an active member of this room.";
  }
  if (normalized.includes("decimal places")) {
    return "Enter an amount with at most two decimal places.";
  }
  if (normalized.includes("greater than zero")) {
    return "Amount must be greater than zero.";
  }
  if (normalized.includes("too large")) {
    return "That amount is too large.";
  }
  if (normalized.includes("cycle does not belong")) {
    return "The selected cycle does not belong to this room.";
  }
  if (normalized.includes("archived")) {
    return "This room is archived and cannot accept settlement changes.";
  }
  if (normalized.includes("not found")) {
    return "This payment no longer exists. Refresh the page.";
  }
  if (normalized.includes("active room members")) {
    return "Only active room members can change settlement payments.";
  }

  return "Could not update the settlement. Refresh the page and try again.";
}

function revalidateSettlementPaths(roomId: string) {
  revalidatePath(`/rooms/${roomId}/settlements`);
  revalidatePath(`/rooms/${roomId}/balances`);
  revalidatePath(`/rooms/${roomId}`);
  revalidatePath(`/rooms/${roomId}/cycles`);
  revalidatePath(`/rooms/${roomId}/expenses`);
  revalidatePath("/dashboard");
}

function readSettlementForm(formData: FormData) {
  const note = String(formData.get("note") ?? "").trim();

  return {
    roomId: String(formData.get("roomId") ?? ""),
    cycleId: String(formData.get("cycleId") ?? ""),
    toUserId: String(formData.get("toUserId") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    paymentDate: String(formData.get("paymentDate") ?? ""),
    note: note || undefined,
  };
}

export async function submitSettlementPayment(
  _prevState: SettlementActionState,
  formData: FormData,
): Promise<SettlementActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = submitSettlementSchema.safeParse(
    readSettlementForm(formData),
  );

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  const amountPaise = parsePaise(parsed.data.amount);

  if (amountPaise === null || amountPaise <= 0) {
    return {
      status: "error",
      message: "Amount must be greater than zero.",
      fieldErrors: { amount: ["Amount must be greater than zero."] },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_settlement_payment", {
    p_room_id: parsed.data.roomId,
    p_cycle_id: parsed.data.cycleId,
    p_from_user_id: user.id,
    p_to_user_id: parsed.data.toUserId,
    p_amount: paiseToAmount(amountPaise),
    p_payment_date: parsed.data.paymentDate,
    p_note: parsed.data.note ?? null,
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlySettlementError(error?.message ?? ""),
    };
  }

  revalidateSettlementPaths(parsed.data.roomId);

  return {
    status: "success",
    message:
      "Payment submitted. It will appear in balances once the receiver confirms it.",
    paymentId: data,
  };
}

async function decidePayment(
  formData: FormData,
  decision: "confirm" | "reject",
): Promise<SettlementActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = settlementDecisionSchema.safeParse({
    roomId: formData.get("roomId"),
    cycleId: formData.get("cycleId"),
    paymentId: formData.get("paymentId"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Choose a valid payment.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  const supabase = await createClient();
  const { data, error } =
    decision === "confirm"
      ? await supabase.rpc("confirm_settlement_payment", {
          p_payment_id: parsed.data.paymentId,
        })
      : await supabase.rpc("reject_settlement_payment", {
          p_payment_id: parsed.data.paymentId,
        });

  if (error || !data) {
    return {
      status: "error",
      message: friendlySettlementError(error?.message ?? ""),
    };
  }

  revalidateSettlementPaths(parsed.data.roomId);

  return {
    status: "success",
    message:
      decision === "confirm"
        ? "Payment confirmed. Balances have been updated."
        : "Payment rejected. Balances are unchanged.",
    paymentId: data,
  };
}

export async function confirmSettlementPayment(
  _prevState: SettlementActionState,
  formData: FormData,
): Promise<SettlementActionState> {
  return decidePayment(formData, "confirm");
}

export async function rejectSettlementPayment(
  _prevState: SettlementActionState,
  formData: FormData,
): Promise<SettlementActionState> {
  return decidePayment(formData, "reject");
}
