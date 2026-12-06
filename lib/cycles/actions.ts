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
  closeCycleSchema,
  createCycleSchema,
} from "@/lib/validations/cycle";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { CycleActionState } from "@/lib/cycles/types";

function friendlyCreateCycleError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) return SCHEMA_NOT_READY_MESSAGE;
  if (normalized.includes("not authenticated")) {
    return "Your session expired. Sign in again and retry.";
  }
  if (normalized.includes("only the room owner")) {
    return "Only the room owner can create expense cycles.";
  }
  if (normalized.includes("already closed")) {
    return "This cycle is already closed.";
  }
  if (normalized.includes("archived")) {
    return "This room is archived and cannot start a new cycle.";
  }
  if (normalized.includes("close the current cycle")) {
    return "Close the current cycle before creating the next one.";
  }
  if (normalized.includes("overlap")) {
    return "These dates overlap an existing cycle. Choose a non-overlapping range.";
  }
  if (normalized.includes("cycle name")) {
    return "Choose a cycle name between 1 and 60 characters.";
  }
  if (normalized.includes("end date")) {
    return "The cycle end date must be on or after the start date.";
  }
  if (normalized.includes("start and end")) {
    return "Choose both a start date and an end date.";
  }

  return "Could not create the cycle. Check the details and try again.";
}

function friendlyCloseCycleError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) return SCHEMA_NOT_READY_MESSAGE;
  if (normalized.includes("not authenticated")) {
    return "Your session expired. Sign in again and retry.";
  }
  if (normalized.includes("not found")) {
    return "This cycle no longer exists.";
  }
  if (normalized.includes("only the room owner")) {
    return "Only the room owner can close expense cycles.";
  }
  if (normalized.includes("already closed")) {
    return "This cycle is already closed.";
  }
  if (normalized.includes("settlement payment")) {
    return "Resolve submitted settlement payments for this cycle before closing it.";
  }

  return "Could not close the cycle. Try again.";
}

export async function createExpenseCycle(
  _prevState: CycleActionState,
  formData: FormData,
): Promise<CycleActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = createCycleSchema.safeParse({
    roomId: formData.get("roomId"),
    name: formData.get("name"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_expense_cycle", {
    p_room_id: parsed.data.roomId,
    p_name: parsed.data.name,
    p_start_date: parsed.data.startDate,
    p_end_date: parsed.data.endDate,
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyCreateCycleError(error?.message ?? ""),
    };
  }

  revalidatePath(`/rooms/${parsed.data.roomId}/cycles`);
  revalidatePath(`/rooms/${parsed.data.roomId}`);
  redirect(`/rooms/${parsed.data.roomId}/cycles?created=1`);
}

export async function closeExpenseCycle(
  _prevState: CycleActionState,
  formData: FormData,
): Promise<CycleActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = closeCycleSchema.safeParse({
    roomId: formData.get("roomId"),
    cycleId: formData.get("cycleId"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Choose a valid cycle.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("close_expense_cycle", {
    p_cycle_id: parsed.data.cycleId,
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyCloseCycleError(error?.message ?? ""),
    };
  }

  revalidatePath(`/rooms/${parsed.data.roomId}/cycles`);
  revalidatePath(`/rooms/${parsed.data.roomId}`);
  redirect(`/rooms/${parsed.data.roomId}/cycles?closed=1`);
}
