"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  isMissingSchema,
  NOT_CONFIGURED_MESSAGE,
  SCHEMA_NOT_READY_MESSAGE,
  toFieldErrors,
} from "@/lib/action-state";
import {
  deleteExpenseSchema,
  expenseFormSchema,
  type ExpenseFormInput,
} from "@/lib/validations/expense";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { paiseToAmount, parsePaise } from "@/lib/money";
import type { Json } from "@/types/database";
import type { ExpenseActionState } from "@/lib/expenses/types";

function friendlyExpenseError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) return SCHEMA_NOT_READY_MESSAGE;
  if (normalized.includes("not authenticated")) {
    return "Your session expired. Sign in again and retry.";
  }
  if (normalized.includes("cycle does not belong")) {
    return "The selected cycle does not belong to this room.";
  }
  if (normalized.includes("no longer exists") || normalized.includes("not found")) {
    return "This expense no longer exists.";
  }
  if (normalized.includes("does not exist")) {
    return SCHEMA_NOT_READY_MESSAGE;
  }
  if (normalized.includes("only the person who created or paid")) {
    return "Only the person who created or paid for this expense can change it.";
  }
  if (normalized.includes("closed cycle") || normalized.includes("read-only")) {
    return "Closed cycles are read-only, so this expense can no longer be changed.";
  }
  if (normalized.includes("confirmed settlement")) {
    return "Confirmed settlements make this expense read-only. Use an adjustment workflow once settlements are available.";
  }
  if (normalized.includes("archived")) {
    return "This room is archived and cannot accept expense changes.";
  }
  if (normalized.includes("no active expense cycle")) {
    return "This room has no active cycle. Create the next cycle before adding expenses.";
  }
  if (
    normalized.includes("inside the active cycle") ||
    normalized.includes("inside the selected cycle")
  ) {
    return "The expense date must fall inside the active cycle.";
  }
  if (normalized.includes("title")) {
    return "Choose a title between 1 and 120 characters.";
  }
  if (normalized.includes("description")) {
    return "Description must be 500 characters or fewer.";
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
  if (normalized.includes("category")) {
    return "Choose a valid category.";
  }
  if (normalized.includes("payer")) {
    return "The payer must be an active member of this room.";
  }
  if (normalized.includes("active room members")) {
    return "Only active room members can change this expense.";
  }
  if (normalized.includes("only once")) {
    return "Each member can appear only once in the split.";
  }
  if (normalized.includes("every split participant")) {
    return "Every split participant must be an active member of this room.";
  }
  if (normalized.includes("share amount")) {
    return "Enter a valid share amount for every selected member.";
  }
  if (normalized.includes("split total")) {
    return "Shares must add up to the expense amount exactly.";
  }
  if (normalized.includes("select at least one")) {
    return "Select at least one member to split with.";
  }

  return "Could not save the expense. Check the details and try again.";
}

function readExpenseForm(formData: FormData) {
  const participantIds = formData
    .getAll("participant")
    .map((value) => String(value));

  const shares: Record<string, string> = {};

  for (const userId of participantIds) {
    const share = formData.get(`share_${userId}`);

    if (typeof share === "string") {
      shares[userId] = share;
    }
  }

  const description = String(formData.get("description") ?? "").trim();
  const expenseId = formData.get("expenseId");

  return {
    roomId: String(formData.get("roomId") ?? ""),
    expenseId: typeof expenseId === "string" && expenseId ? expenseId : undefined,
    title: String(formData.get("title") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    paidBy: String(formData.get("paidBy") ?? ""),
    expenseDate: String(formData.get("expenseDate") ?? ""),
    splitType: String(formData.get("splitType") ?? "equal"),
    description: description || undefined,
    participantIds,
    shares,
  };
}

function buildSplits(input: ExpenseFormInput): Json {
  if (input.splitType === "equal") {
    return input.participantIds.map((userId) => ({ user_id: userId }));
  }

  return input.participantIds.map((userId) => {
    const paise = parsePaise(input.shares?.[userId] ?? "");

    return {
      user_id: userId,
      share_amount: paiseToAmount(paise ?? 0),
    };
  });
}

function amountFromInput(input: ExpenseFormInput) {
  const paise = parsePaise(input.amount);

  return paiseToAmount(paise ?? 0);
}

function revalidateExpensePaths(roomId: string, expenseId?: string) {
  revalidatePath(`/rooms/${roomId}/expenses`);
  revalidatePath(`/rooms/${roomId}`);
  revalidatePath(`/rooms/${roomId}/cycles`);
  revalidatePath("/dashboard");

  if (expenseId) {
    revalidatePath(`/rooms/${roomId}/expenses/${expenseId}`);
  }
}

export async function createExpense(
  _prevState: ExpenseActionState,
  formData: FormData,
): Promise<ExpenseActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = expenseFormSchema.safeParse(readExpenseForm(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_expense", {
    p_room_id: parsed.data.roomId,
    p_title: parsed.data.title,
    p_amount: amountFromInput(parsed.data),
    p_category_id: parsed.data.categoryId,
    p_paid_by: parsed.data.paidBy,
    p_expense_date: parsed.data.expenseDate,
    p_split_type: parsed.data.splitType,
    p_description: parsed.data.description ?? null,
    p_splits: buildSplits(parsed.data),
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyExpenseError(error?.message ?? ""),
    };
  }

  revalidateExpensePaths(parsed.data.roomId, data);
  redirect(`/rooms/${parsed.data.roomId}/expenses/${data}?created=1`);
}

export async function updateExpense(
  _prevState: ExpenseActionState,
  formData: FormData,
): Promise<ExpenseActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = expenseFormSchema.safeParse(readExpenseForm(formData));

  if (!parsed.success || !parsed.data.expenseId) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: parsed.success
        ? { expenseId: ["Choose a valid expense."] }
        : toFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("update_expense", {
    p_expense_id: parsed.data.expenseId,
    p_title: parsed.data.title,
    p_amount: amountFromInput(parsed.data),
    p_category_id: parsed.data.categoryId,
    p_paid_by: parsed.data.paidBy,
    p_expense_date: parsed.data.expenseDate,
    p_split_type: parsed.data.splitType,
    p_description: parsed.data.description ?? null,
    p_splits: buildSplits(parsed.data),
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyExpenseError(error?.message ?? ""),
    };
  }

  revalidateExpensePaths(parsed.data.roomId, parsed.data.expenseId);
  redirect(
    `/rooms/${parsed.data.roomId}/expenses/${parsed.data.expenseId}?updated=1`,
  );
}

export async function deleteExpense(
  _prevState: ExpenseActionState,
  formData: FormData,
): Promise<ExpenseActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = deleteExpenseSchema.safeParse({
    roomId: formData.get("roomId"),
    expenseId: formData.get("expenseId"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Choose a valid expense.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_expense", {
    p_expense_id: parsed.data.expenseId,
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyExpenseError(error?.message ?? ""),
    };
  }

  revalidateExpensePaths(parsed.data.roomId, parsed.data.expenseId);
  redirect(`/rooms/${parsed.data.roomId}/expenses?deleted=1`);
}
