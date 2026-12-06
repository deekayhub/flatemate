import "server-only";

import { cache } from "react";

import { getCycleBalances } from "@/lib/balances/dal";
import {
  amountToPaise,
  type SettlementSuggestion,
} from "@/lib/balances/engine";
import { getExpenses } from "@/lib/expenses/dal";
import type { RoomMemberWithProfile } from "@/lib/rooms/dal";
import type { MemberRole, MemberStatus } from "@/types/database";

export type CategoryBreakdownItem = {
  categoryId: string | null;
  name: string;
  totalPaise: number;
  count: number;
};

export type ExpenseTrendPoint = {
  date: string;
  totalPaise: number;
};

export type MemberSummaryItem = {
  userId: string;
  name: string;
  isCurrentUser: boolean;
  role: MemberRole;
  status: MemberStatus;
  paidPaise: number;
  sharePaise: number;
  remainingPaise: number;
  openingPaise: number;
};

export type RoomDashboard = {
  totalExpensePaise: number;
  expenseCount: number;
  myPaidPaise: number;
  mySharePaise: number;
  myRemainingPaise: number;
  categoryBreakdown: CategoryBreakdownItem[];
  trend: ExpenseTrendPoint[];
  members: MemberSummaryItem[];
  owes: SettlementSuggestion[];
  owedToYou: SettlementSuggestion[];
  suggestionCount: number;
  hasOpeningBalances: boolean;
  hasConfirmedSettlements: boolean;
};

/**
 * Aggregates everything the room dashboard needs for one cycle.
 *
 * Balances come from the shared balance engine so the dashboard, balances page
 * and settlement suggestions can never disagree. Category and daily totals are
 * derived from the same live (non-deleted) expense rows. Caller must already
 * have room access; RLS scopes every read to the signed-in member.
 */
export const getRoomDashboard = cache(
  async (
    roomId: string,
    cycleId: string,
    members: RoomMemberWithProfile[],
    currentUserId: string,
  ): Promise<RoomDashboard> => {
    const [expenses, balanceSnapshot] = await Promise.all([
      getExpenses(roomId, { cycleId }),
      getCycleBalances(
        roomId,
        cycleId,
        members.map((member) => ({ userId: member.user_id })),
      ),
    ]);

    const categoryTotals = new Map<string, CategoryBreakdownItem>();
    const dailyTotals = new Map<string, number>();

    for (const expense of expenses) {
      const amountPaise = amountToPaise(expense.amount);
      const categoryKey = expense.category_id ?? "uncategorised";
      const category = categoryTotals.get(categoryKey);

      if (category) {
        category.totalPaise += amountPaise;
        category.count += 1;
      } else {
        categoryTotals.set(categoryKey, {
          categoryId: expense.category_id ?? null,
          name: expense.category?.name ?? "Uncategorised",
          totalPaise: amountPaise,
          count: 1,
        });
      }

      dailyTotals.set(
        expense.expense_date,
        (dailyTotals.get(expense.expense_date) ?? 0) + amountPaise,
      );
    }

    const categoryBreakdown = [...categoryTotals.values()].sort(
      (a, b) => b.totalPaise - a.totalPaise || a.name.localeCompare(b.name),
    );

    // A small trend chart stays readable with up to 14 spending days. If the
    // cycle has more, the most recent days are the most useful.
    const trend = [...dailyTotals.entries()]
      .map(([date, totalPaise]) => ({ date, totalPaise }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    const memberById = new Map(
      members.map((member) => [member.user_id, member]),
    );

    const memberSummary: MemberSummaryItem[] = balanceSnapshot.balances.members.map(
      (balance) => {
        const member = memberById.get(balance.userId);

        return {
          userId: balance.userId,
          name: member?.profile?.full_name ?? "FlatMate member",
          isCurrentUser: balance.userId === currentUserId,
          role: member?.role ?? "member",
          status: member?.status ?? "inactive",
          paidPaise: balance.paidPaise,
          sharePaise: balance.sharePaise,
          remainingPaise: balance.remainingPaise,
          openingPaise: balance.openingPaise,
        };
      },
    );

    const myBalance = balanceSnapshot.balances.members.find(
      (balance) => balance.userId === currentUserId,
    );
    const suggestions = balanceSnapshot.balances.suggestions;

    return {
      totalExpensePaise: balanceSnapshot.balances.totalExpensePaise,
      expenseCount: expenses.length,
      myPaidPaise: myBalance?.paidPaise ?? 0,
      mySharePaise: myBalance?.sharePaise ?? 0,
      myRemainingPaise: myBalance?.remainingPaise ?? 0,
      categoryBreakdown,
      trend,
      members: memberSummary,
      owes: suggestions.filter(
        (suggestion) => suggestion.fromUserId === currentUserId,
      ),
      owedToYou: suggestions.filter(
        (suggestion) => suggestion.toUserId === currentUserId,
      ),
      suggestionCount: suggestions.length,
      hasOpeningBalances: balanceSnapshot.hasOpeningBalances,
      hasConfirmedSettlements: balanceSnapshot.hasConfirmedSettlements,
    };
  },
);
