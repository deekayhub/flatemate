import "server-only";

import { cache } from "react";

import { amountToPaise } from "@/lib/balances/engine";
import { createClient } from "@/lib/supabase/server";
import type {
  Profile,
  Settlement,
  SettlementPayment,
} from "@/types/database";

export type SettlementUser = Pick<Profile, "id" | "full_name">;

export type SettlementPaymentView = SettlementPayment & {
  submitter: SettlementUser | null;
  confirmer: SettlementUser | null;
  payer: SettlementUser | null;
  receiver: SettlementUser | null;
};

export type SettlementThreadView = Settlement & {
  payer: SettlementUser | null;
  receiver: SettlementUser | null;
  /** Newest first. */
  payments: SettlementPaymentView[];
  confirmedPaise: number;
  pendingPaise: number;
  remainingPaise: number;
};

/**
 * Load every settlement thread and payment for one cycle, with the profiles
 * needed to render history without extra round trips. RLS limits the read to
 * active room members.
 */
export const getCycleSettlements = cache(
  async (
    roomId: string,
    cycleId: string,
  ): Promise<SettlementThreadView[]> => {
    const supabase = await createClient();
    const { data: settlements, error } = await supabase
      .from("settlements")
      .select("*")
      .eq("room_id", roomId)
      .eq("cycle_id", cycleId)
      .order("created_at", { ascending: false });

    if (error || !settlements?.length) return [];

    const { data: payments } = await supabase
      .from("settlement_payments")
      .select("*")
      .in(
        "settlement_id",
        settlements.map((settlement) => settlement.id),
      )
      .order("created_at", { ascending: false });

    const paymentRows = payments ?? [];
    const userIds = [
      ...new Set([
        ...settlements.flatMap((settlement) => [
          settlement.from_user_id,
          settlement.to_user_id,
        ]),
        ...paymentRows.flatMap((payment) =>
          payment.confirmed_by
            ? [payment.submitted_by, payment.confirmed_by]
            : [payment.submitted_by],
        ),
      ]),
    ];

    const { data: profiles } =
      userIds.length > 0
        ? await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", userIds)
        : { data: [] };

    const profileById = new Map(
      (profiles ?? []).map((profile) => [profile.id, profile]),
    );

    const paymentsBySettlement = new Map<string, SettlementPaymentView[]>();

    for (const payment of paymentRows) {
      const settlement = settlements.find(
        (row) => row.id === payment.settlement_id,
      );

      if (!settlement) continue;

      const view: SettlementPaymentView = {
        ...payment,
        submitter: profileById.get(payment.submitted_by) ?? null,
        confirmer: payment.confirmed_by
          ? (profileById.get(payment.confirmed_by) ?? null)
          : null,
        payer: profileById.get(settlement.from_user_id) ?? null,
        receiver: profileById.get(settlement.to_user_id) ?? null,
      };

      const list = paymentsBySettlement.get(settlement.id) ?? [];
      list.push(view);
      paymentsBySettlement.set(settlement.id, list);
    }

    return settlements.map((settlement) => {
      const threadPayments =
        paymentsBySettlement.get(settlement.id) ?? [];
      const confirmedPaise = threadPayments.reduce(
        (total, payment) =>
          payment.status === "confirmed"
            ? total + amountToPaise(payment.amount)
            : total,
        0,
      );
      const pendingPaise = threadPayments.reduce(
        (total, payment) =>
          payment.status === "submitted"
            ? total + amountToPaise(payment.amount)
            : total,
        0,
      );
      const suggestedPaise = amountToPaise(settlement.suggested_amount);

      return {
        ...settlement,
        payer: profileById.get(settlement.from_user_id) ?? null,
        receiver: profileById.get(settlement.to_user_id) ?? null,
        payments: threadPayments,
        confirmedPaise,
        pendingPaise,
        remainingPaise: Math.max(0, suggestedPaise - confirmedPaise),
      };
    });
  },
);

/** Find the open thread for a suggested payer → receiver transfer. */
export function findSettlementThread(
  threads: SettlementThreadView[],
  fromUserId: string,
  toUserId: string,
) {
  return (
    threads.find(
      (thread) =>
        thread.status === "open" &&
        thread.from_user_id === fromUserId &&
        thread.to_user_id === toUserId,
    ) ?? null
  );
}
