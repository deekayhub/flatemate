import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { ExpenseCycle } from "@/types/database";

/** All cycles for a room, newest first. RLS limits this to active members. */
export const getExpenseCycles = cache(
  async (roomId: string): Promise<ExpenseCycle[]> => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("expense_cycles")
      .select("*")
      .eq("room_id", roomId)
      .order("start_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) return [];

    return data ?? [];
  },
);
