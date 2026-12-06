// Balance engine. All money is handled as integer paise so member balances
// always sum to zero and suggested transfers never lose or invent a paisa.
//
// Ledger model (matches the PRD):
//   paid  -> credit for the payer
//   share -> debit for every split participant
//   opening balance -> signed carry-forward position (positive = gets back)
//   confirmed settlement paid -> reduces the payer's debt
//   confirmed settlement received -> reduces the receiver's credit
//
// Only confirmed settlement payments are passed in; submitted or rejected
// payments must not change balances.

export type BalanceMemberInput = {
  userId: string;
};

export type PaidExpense = {
  paidBy: string;
  amountPaise: number;
};

export type ExpenseShare = {
  userId: string;
  sharePaise: number;
};

export type ConfirmedSettlementPayment = {
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
};

export type OpeningBalanceInput = {
  userId: string;
  amountPaise: number;
};

export type BalanceSource = {
  members: BalanceMemberInput[];
  expenses?: PaidExpense[];
  splits?: ExpenseShare[];
  confirmedPayments?: ConfirmedSettlementPayment[];
  openingBalances?: OpeningBalanceInput[];
};

export type MemberBalance = {
  userId: string;
  openingPaise: number;
  paidPaise: number;
  sharePaise: number;
  netBeforeSettlementPaise: number;
  settlementsPaidPaise: number;
  settlementsReceivedPaise: number;
  remainingPaise: number;
};

export type SettlementSuggestion = {
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
};

export type BalanceResult = {
  members: MemberBalance[];
  suggestions: SettlementSuggestion[];
  totalExpensePaise: number;
  totalOpeningPaise: number;
  totalRemainingPaise: number;
  isZeroSum: boolean;
};

function emptyBalance(userId: string): MemberBalance {
  return {
    userId,
    openingPaise: 0,
    paidPaise: 0,
    sharePaise: 0,
    netBeforeSettlementPaise: 0,
    settlementsPaidPaise: 0,
    settlementsReceivedPaise: 0,
    remainingPaise: 0,
  };
}

function compareIds(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Deterministic greedy matching. Creditors and debtors are ordered by the
 * largest remaining balance first, with member id as a stable tie-breaker.
 * Each step settles the smaller of the two outstanding amounts, so every
 * suggestion is a positive, exact paise value.
 */
export function suggestSettlements(
  balances: Pick<MemberBalance, "userId" | "remainingPaise">[],
): SettlementSuggestion[] {
  const creditors = balances
    .filter((balance) => balance.remainingPaise > 0)
    .map((balance) => ({
      userId: balance.userId,
      remainingPaise: balance.remainingPaise,
    }))
    .sort(
      (a, b) =>
        b.remainingPaise - a.remainingPaise || compareIds(a.userId, b.userId),
    );

  const debtors = balances
    .filter((balance) => balance.remainingPaise < 0)
    .map((balance) => ({
      userId: balance.userId,
      remainingPaise: balance.remainingPaise,
    }))
    .sort(
      (a, b) =>
        a.remainingPaise - b.remainingPaise || compareIds(a.userId, b.userId),
    );

  const suggestions: SettlementSuggestion[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountPaise = Math.min(-debtor.remainingPaise, creditor.remainingPaise);

    if (amountPaise > 0) {
      suggestions.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountPaise,
      });
    }

    debtor.remainingPaise += amountPaise;
    creditor.remainingPaise -= amountPaise;

    if (debtor.remainingPaise === 0) debtorIndex += 1;
    if (creditor.remainingPaise === 0) creditorIndex += 1;
  }

  return suggestions;
}

/**
 * Aggregate authoritative expense, split, opening-balance and confirmed
 * settlement rows into per-member balances and suggested transfers.
 *
 * Members are returned in the order supplied. Any user referenced by a row but
 * missing from `members` is appended with a zero balance, so the zero-sum
 * guarantee still covers historical rows.
 */
export function calculateBalances(source: BalanceSource): BalanceResult {
  const balances = new Map<string, MemberBalance>();

  function ensure(userId: string) {
    let balance = balances.get(userId);

    if (!balance) {
      balance = emptyBalance(userId);
      balances.set(userId, balance);
    }

    return balance;
  }

  for (const member of source.members) {
    ensure(member.userId);
  }

  let totalExpensePaise = 0;

  for (const expense of source.expenses ?? []) {
    const balance = ensure(expense.paidBy);
    balance.paidPaise += expense.amountPaise;
    totalExpensePaise += expense.amountPaise;
  }

  for (const split of source.splits ?? []) {
    const balance = ensure(split.userId);
    balance.sharePaise += split.sharePaise;
  }

  for (const opening of source.openingBalances ?? []) {
    const balance = ensure(opening.userId);
    balance.openingPaise += opening.amountPaise;
  }

  for (const payment of source.confirmedPayments ?? []) {
    const payer = ensure(payment.fromUserId);
    const receiver = ensure(payment.toUserId);

    payer.settlementsPaidPaise += payment.amountPaise;
    receiver.settlementsReceivedPaise += payment.amountPaise;
  }

  const members = [...balances.values()];

  for (const balance of members) {
    balance.netBeforeSettlementPaise =
      balance.openingPaise + balance.paidPaise - balance.sharePaise;
    balance.remainingPaise =
      balance.netBeforeSettlementPaise +
      balance.settlementsPaidPaise -
      balance.settlementsReceivedPaise;
  }

  const totalRemainingPaise = members.reduce(
    (total, balance) => total + balance.remainingPaise,
    0,
  );
  const totalOpeningPaise = members.reduce(
    (total, balance) => total + balance.openingPaise,
    0,
  );

  return {
    members,
    suggestions: suggestSettlements(members),
    totalExpensePaise,
    totalOpeningPaise,
    totalRemainingPaise,
    isZeroSum: totalRemainingPaise === 0,
  };
}

/** Convert a numeric database amount (rupees) into integer paise. */
export function amountToPaise(value: number | string) {
  const amount = typeof value === "number" ? value : Number(value);

  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}
