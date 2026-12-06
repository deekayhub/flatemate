import "server-only";

import { cache } from "react";

import {
  amountToPaise,
  calculateBalances,
  type BalanceResult,
  type ConfirmedSettlementPayment,
} from "@/lib/balances/engine";
import { createClient } from "@/lib/supabase/server";

export type CycleBalanceSnapshot = {
  balances: BalanceResult;
  hasOpeningBalances: boolean;
  hasConfirmedSettlements: boolean;
};

const EMPTY_SNAPSHOT: CycleBalanceSnapshot = {
  balances: calculateBalances({ members: [] }),
  hasOpeningBalances: false,
  hasConfirmedSettlements: false,
};

/**
 * Read the authoritative rows for one cycle and aggregate them with the
 * balance engine. Amounts are converted to paise exactly once, at the boundary,
 * so every downstream calculation is integer-only.
 *
 * Caller must already have room access. RLS limits all reads to active room
 * members.
 */
export const getCycleBalances = cache(
  async (
    roomId: string,
    cycleId: string,
    members: { userId: string }[],
  ): Promise<CycleBalanceSnapshot> => {
    const supabase = await createClient();

    const [expensesResult, openingResult, settlementsResult] =
      await Promise.all([
        supabase
          .from("expenses")
          .select("id, paid_by, amount")
          .eq("room_id", roomId)
          .eq("cycle_id", cycleId)
          .is("deleted_at", null),
        supabase
          .from("opening_balances")
          .select("user_id, amount")
          .eq("room_id", roomId)
          .eq("cycle_id", cycleId),
        supabase
          .from("settlements")
          .select("id, from_user_id, to_user_id")
          .eq("room_id", roomId)
          .eq("cycle_id", cycleId),
      ]);

    if (expensesResult.error || settlementsResult.error) {
      return { ...EMPTY_SNAPSHOT, balances: calculateBalances({ members }) };
    }

    const expenses = expensesResult.data ?? [];
    const openingBalances = openingResult.data ?? [];
    const settlements = settlementsResult.data ?? [];

    const [splitsResult, paymentsResult] = await Promise.all([
      expenses.length > 0
        ? supabase
            .from("expense_splits")
            .select("user_id, share_amount")
            .in(
              "expense_id",
              expenses.map((expense) => expense.id),
            )
        : Promise.resolve({ data: [], error: null }),
      settlements.length > 0
        ? supabase
            .from("settlement_payments")
            .select("settlement_id, amount")
            .in(
              "settlement_id",
              settlements.map((settlement) => settlement.id),
            )
            .eq("status", "confirmed")
        : Promise.resolve({ data: [], error: null }),
    ]);

    const splits = splitsResult.data ?? [];
    const payments = paymentsResult.data ?? [];

    const settlementById = new Map(
      settlements.map((settlement) => [settlement.id, settlement]),
    );

    const confirmedPayments: ConfirmedSettlementPayment[] = payments.flatMap(
      (payment) => {
        const settlement = settlementById.get(payment.settlement_id);

        if (!settlement) return [];

        return [
          {
            fromUserId: settlement.from_user_id,
            toUserId: settlement.to_user_id,
            amountPaise: amountToPaise(payment.amount),
          },
        ];
      },
    );

    const balances = calculateBalances({
      members,
      expenses: expenses.map((expense) => ({
        paidBy: expense.paid_by,
        amountPaise: amountToPaise(expense.amount),
      })),
      splits: splits.map((split) => ({
        userId: split.user_id,
        sharePaise: amountToPaise(split.share_amount),
      })),
      openingBalances: openingBalances.map((opening) => ({
        userId: opening.user_id,
        amountPaise: amountToPaise(opening.amount),
      })),
      confirmedPayments,
    });

    return {
      balances,
      hasOpeningBalances: openingBalances.length > 0,
      hasConfirmedSettlements: confirmedPayments.length > 0,
    };
  },
);
