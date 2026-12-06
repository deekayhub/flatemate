import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type {
  Expense,
  ExpenseCategory,
  ExpenseCycle,
  ExpenseSplit,
  Profile,
  SplitType,
} from "@/types/database";

export type ExpenseUser = Pick<Profile, "id" | "full_name">;

export type ExpenseWithMeta = Expense & {
  category: ExpenseCategory | null;
  payer: ExpenseUser | null;
  creator: ExpenseUser | null;
};

export type ExpenseSplitWithProfile = ExpenseSplit & {
  profile: ExpenseUser | null;
};

export type ExpenseDetail = ExpenseWithMeta & {
  cycle: ExpenseCycle | null;
  splits: ExpenseSplitWithProfile[];
};

export type ExpenseFilters = {
  cycleId?: string;
  categoryId?: string;
  paidBy?: string;
  search?: string;
  from?: string;
  to?: string;
  splitType?: SplitType;
  limit?: number;
};

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

async function attachExpenseMeta(
  rows: Expense[],
): Promise<ExpenseWithMeta[]> {
  if (rows.length === 0) return [];

  const supabase = await createClient();
  const categoryIds = [...new Set(rows.map((row) => row.category_id))];
  const userIds = [
    ...new Set(rows.flatMap((row) => [row.paid_by, row.created_by])),
  ];

  const [categoriesResult, profilesResult] = await Promise.all([
    supabase.from("expense_categories").select("*").in("id", categoryIds),
    supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", userIds),
  ]);

  const categories = new Map(
    (categoriesResult.data ?? []).map((category) => [category.id, category]),
  );
  const profiles = new Map(
    (profilesResult.data ?? []).map((profile) => [profile.id, profile]),
  );

  return rows.map((row) => ({
    ...row,
    category: categories.get(row.category_id) ?? null,
    payer: profiles.get(row.paid_by) ?? null,
    creator: profiles.get(row.created_by) ?? null,
  }));
}

export const getExpenseCategories = cache(async (): Promise<ExpenseCategory[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("expense_categories")
    .select("*")
    .order("name", { ascending: true });

  return data ?? [];
});

export const getExpenses = cache(
  async (
    roomId: string,
    filters: ExpenseFilters = {},
  ): Promise<ExpenseWithMeta[]> => {
    const supabase = await createClient();
    let query = supabase
      .from("expenses")
      .select("*")
      .eq("room_id", roomId)
      .is("deleted_at", null);

    if (filters.cycleId) query = query.eq("cycle_id", filters.cycleId);
    if (filters.categoryId) {
      query = query.eq("category_id", filters.categoryId);
    }
    if (filters.paidBy) query = query.eq("paid_by", filters.paidBy);
    if (filters.splitType) query = query.eq("split_type", filters.splitType);
    if (filters.from) query = query.gte("expense_date", filters.from);
    if (filters.to) query = query.lte("expense_date", filters.to);
    if (filters.search) {
      query = query.ilike("title", `%${escapeLike(filters.search)}%`);
    }

    const { data, error } = await query
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(filters.limit ?? 500);

    if (error || !data) return [];

    return attachExpenseMeta(data);
  },
);

export const getRecentExpenses = cache(
  async (roomId: string, limit = 5): Promise<ExpenseWithMeta[]> =>
    getExpenses(roomId, { limit }),
);

export const getExpense = cache(
  async (roomId: string, expenseId: string): Promise<ExpenseDetail | null> => {
    const supabase = await createClient();
    const { data: expense, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("id", expenseId)
      .eq("room_id", roomId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error || !expense) return null;

    const [meta, cycleResult, splitsResult] = await Promise.all([
      attachExpenseMeta([expense]),
      supabase
        .from("expense_cycles")
        .select("*")
        .eq("id", expense.cycle_id)
        .maybeSingle(),
      supabase
        .from("expense_splits")
        .select("*")
        .eq("expense_id", expense.id)
        .order("share_amount", { ascending: false }),
    ]);

    const splits = splitsResult.data ?? [];
    const splitUserIds = splits.map((split) => split.user_id);
    const profilesResult =
      splitUserIds.length > 0
        ? await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", splitUserIds)
        : null;

    const profiles = new Map(
      (profilesResult?.data ?? []).map((profile) => [profile.id, profile]),
    );

    return {
      ...meta[0],
      cycle: cycleResult.data ?? null,
      splits: splits.map((split) => ({
        ...split,
        profile: profiles.get(split.user_id) ?? null,
      })),
    };
  },
);

export type CycleExpenseSummary = {
  count: number;
  totalPaise: number;
};
export const getCycleExpenseSummary = cache(
  async (roomId: string, cycleId: string): Promise<CycleExpenseSummary> => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("expenses")
      .select("amount")
      .eq("room_id", roomId)
      .eq("cycle_id", cycleId)
      .is("deleted_at", null);

    if (error || !data) return { count: 0, totalPaise: 0 };

    const totalPaise = data.reduce(
      (total, row) => total + Math.round(Number(row.amount) * 100),
      0,
    );

    return { count: data.length, totalPaise };
  },
);

/**
 * Whether a cycle already has confirmed settlement payments. Confirmed
 * financial history must not be changed silently, so expense edits/deletes
 * are blocked in that case.
 */
export const hasConfirmedSettlementPayments = cache(
  async (cycleId: string): Promise<boolean> => {
    const supabase = await createClient();
    const { data: settlements } = await supabase
      .from("settlements")
      .select("id")
      .eq("cycle_id", cycleId);

    if (!settlements?.length) return false;

    const { data: payments } = await supabase
      .from("settlement_payments")
      .select("id")
      .in(
        "settlement_id",
        settlements.map((settlement) => settlement.id),
      )
      .eq("status", "confirmed")
      .limit(1);

    return Boolean(payments?.length);
  },
);
