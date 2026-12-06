import assert from "node:assert/strict";
import { test } from "node:test";

import {
  amountToPaise,
  calculateBalances,
  suggestSettlements,
  type MemberBalance,
} from "./engine.ts";

function totalPaise(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function byUser(members: MemberBalance[]) {
  return new Map(members.map((member) => [member.userId, member]));
}

test("an empty room produces zero balances and no suggestions", () => {
  const result = calculateBalances({ members: [] });

  assert.deepEqual(result.members, []);
  assert.deepEqual(result.suggestions, []);
  assert.equal(result.totalExpensePaise, 0);
  assert.equal(result.totalRemainingPaise, 0);
  assert.equal(result.isZeroSum, true);
});

test("a two-person equal split credits the payer and debits the other member", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }],
    expenses: [{ paidBy: "a", amountPaise: 10_000 }],
    splits: [
      { userId: "a", sharePaise: 5_000 },
      { userId: "b", sharePaise: 5_000 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.paidPaise, 10_000);
  assert.equal(balances.get("a")?.sharePaise, 5_000);
  assert.equal(balances.get("a")?.remainingPaise, 5_000);
  assert.equal(balances.get("b")?.remainingPaise, -5_000);
  assert.equal(result.totalRemainingPaise, 0);
  assert.deepEqual(result.suggestions, [
    { fromUserId: "b", toUserId: "a", amountPaise: 5_000 },
  ]);
});

test("three-way equal split rounding keeps every paisa and stays zero-sum", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }, { userId: "c" }],
    expenses: [{ paidBy: "a", amountPaise: 10_000 }],
    splits: [
      { userId: "a", sharePaise: 3_334 },
      { userId: "b", sharePaise: 3_333 },
      { userId: "c", sharePaise: 3_333 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.remainingPaise, 6_666);
  assert.equal(balances.get("b")?.remainingPaise, -3_333);
  assert.equal(balances.get("c")?.remainingPaise, -3_333);
  assert.equal(result.totalExpensePaise, 10_000);
  assert.equal(result.totalRemainingPaise, 0);
  assert.deepEqual(result.suggestions, [
    { fromUserId: "b", toUserId: "a", amountPaise: 3_333 },
    { fromUserId: "c", toUserId: "a", amountPaise: 3_333 },
  ]);
});

test("the payer can be excluded from the split", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }, { userId: "c" }],
    expenses: [{ paidBy: "a", amountPaise: 9_000 }],
    splits: [
      { userId: "b", sharePaise: 4_500 },
      { userId: "c", sharePaise: 4_500 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.sharePaise, 0);
  assert.equal(balances.get("a")?.remainingPaise, 9_000);
  assert.equal(balances.get("b")?.remainingPaise, -4_500);
  assert.equal(balances.get("c")?.remainingPaise, -4_500);
  assert.equal(result.totalRemainingPaise, 0);
  assert.deepEqual(result.suggestions, [
    { fromUserId: "b", toUserId: "a", amountPaise: 4_500 },
    { fromUserId: "c", toUserId: "a", amountPaise: 4_500 },
  ]);
});

test("custom splits aggregate exactly", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }, { userId: "c" }],
    expenses: [
      { paidBy: "a", amountPaise: 4_000 },
      { paidBy: "b", amountPaise: 6_000 },
    ],
    splits: [
      { userId: "a", sharePaise: 1_234 },
      { userId: "b", sharePaise: 2_345 },
      { userId: "c", sharePaise: 6_421 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.paidPaise, 4_000);
  assert.equal(balances.get("a")?.sharePaise, 1_234);
  assert.equal(balances.get("a")?.remainingPaise, 2_766);
  assert.equal(balances.get("b")?.paidPaise, 6_000);
  assert.equal(balances.get("b")?.sharePaise, 2_345);
  assert.equal(balances.get("b")?.remainingPaise, 3_655);
  assert.equal(balances.get("c")?.remainingPaise, -6_421);
  assert.equal(result.totalExpensePaise, 10_000);
  assert.equal(result.totalRemainingPaise, 0);
});

test("confirmed settlement payments reduce both sides by the same amount", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }],
    expenses: [{ paidBy: "a", amountPaise: 10_000 }],
    splits: [
      { userId: "a", sharePaise: 5_000 },
      { userId: "b", sharePaise: 5_000 },
    ],
    confirmedPayments: [
      { fromUserId: "b", toUserId: "a", amountPaise: 2_000 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.netBeforeSettlementPaise, 5_000);
  assert.equal(balances.get("a")?.settlementsReceivedPaise, 2_000);
  assert.equal(balances.get("a")?.remainingPaise, 3_000);
  assert.equal(balances.get("b")?.settlementsPaidPaise, 2_000);
  assert.equal(balances.get("b")?.remainingPaise, -3_000);
  assert.equal(result.totalRemainingPaise, 0);
  assert.deepEqual(result.suggestions, [
    { fromUserId: "b", toUserId: "a", amountPaise: 3_000 },
  ]);
});

test("a fully settled balance produces no suggestions", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }],
    expenses: [{ paidBy: "a", amountPaise: 10_000 }],
    splits: [
      { userId: "a", sharePaise: 5_000 },
      { userId: "b", sharePaise: 5_000 },
    ],
    confirmedPayments: [
      { fromUserId: "b", toUserId: "a", amountPaise: 5_000 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.remainingPaise, 0);
  assert.equal(balances.get("b")?.remainingPaise, 0);
  assert.deepEqual(result.suggestions, []);
  assert.equal(result.isZeroSum, true);
});

test("opening balances carry forward and stay zero-sum", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }],
    openingBalances: [
      { userId: "a", amountPaise: 12_500 },
      { userId: "b", amountPaise: -12_500 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.openingPaise, 12_500);
  assert.equal(balances.get("a")?.netBeforeSettlementPaise, 12_500);
  assert.equal(balances.get("b")?.remainingPaise, -12_500);
  assert.equal(result.totalOpeningPaise, 0);
  assert.equal(result.totalRemainingPaise, 0);
  assert.deepEqual(result.suggestions, [
    { fromUserId: "b", toUserId: "a", amountPaise: 12_500 },
  ]);
});

test("suggestions are deterministic when balances tie", () => {
  const result = calculateBalances({
    members: [{ userId: "c" }, { userId: "b" }, { userId: "a" }],
    expenses: [{ paidBy: "b", amountPaise: 1_000 }],
    splits: [{ userId: "c", sharePaise: 1_000 }],
    openingBalances: [
      { userId: "a", amountPaise: 500 },
      { userId: "b", amountPaise: -500 },
    ],
  });

  // a and b both end at +5.00 while c owes 10.00. The lower member id wins the
  // tie, so the suggestion order is stable across renders and databases.
  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.remainingPaise, 500);
  assert.equal(balances.get("b")?.remainingPaise, 500);
  assert.equal(balances.get("c")?.remainingPaise, -1_000);
  assert.deepEqual(result.suggestions, [
    { fromUserId: "c", toUserId: "a", amountPaise: 500 },
    { fromUserId: "c", toUserId: "b", amountPaise: 500 },
  ]);
});

test("greedy matching settles every balance within one paisa", () => {
  const balances = [
    { userId: "rahul", remainingPaise: 187_500 },
    { userId: "aman", remainingPaise: -112_500 },
    { userId: "mohit", remainingPaise: -12_500 },
    { userId: "karan", remainingPaise: -62_500 },
  ];

  const suggestions = suggestSettlements(balances);

  assert.deepEqual(suggestions, [
    { fromUserId: "aman", toUserId: "rahul", amountPaise: 112_500 },
    { fromUserId: "karan", toUserId: "rahul", amountPaise: 62_500 },
    { fromUserId: "mohit", toUserId: "rahul", amountPaise: 12_500 },
  ]);

  const paidByDebtors = new Map<string, number>();
  const receivedByCreditors = new Map<string, number>();

  for (const suggestion of suggestions) {
    assert.ok(suggestion.amountPaise > 0);
    paidByDebtors.set(
      suggestion.fromUserId,
      (paidByDebtors.get(suggestion.fromUserId) ?? 0) + suggestion.amountPaise,
    );
    receivedByCreditors.set(
      suggestion.toUserId,
      (receivedByCreditors.get(suggestion.toUserId) ?? 0) +
        suggestion.amountPaise,
    );
  }

  for (const balance of balances) {
    if (balance.remainingPaise < 0) {
      assert.equal(
        paidByDebtors.get(balance.userId),
        -balance.remainingPaise,
      );
    } else {
      assert.equal(
        receivedByCreditors.get(balance.userId),
        balance.remainingPaise,
      );
    }
  }
});

test("a user referenced by an expense but missing from the member list is kept", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }],
    expenses: [{ paidBy: "ghost", amountPaise: 1_000 }],
    splits: [{ userId: "a", sharePaise: 1_000 }],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("ghost")?.remainingPaise, 1_000);
  assert.equal(balances.get("a")?.remainingPaise, -1_000);
  assert.equal(result.totalRemainingPaise, 0);
});

test("duplicate member ids are collapsed", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "a" }, { userId: "b" }],
  });

  assert.equal(result.members.length, 2);
});

test("large but safe amounts stay exact", () => {
  const result = calculateBalances({
    members: [{ userId: "a" }, { userId: "b" }],
    expenses: [{ paidBy: "a", amountPaise: 999_999_999_999 }],
    splits: [
      { userId: "a", sharePaise: 499_999_999_999 },
      { userId: "b", sharePaise: 500_000_000_000 },
    ],
  });

  const balances = byUser(result.members);
  assert.equal(balances.get("a")?.remainingPaise, 500_000_000_000);
  assert.equal(balances.get("b")?.remainingPaise, -500_000_000_000);
  assert.equal(result.totalRemainingPaise, 0);
});

test("amountToPaise rounds numeric database amounts to whole paise", () => {
  assert.equal(amountToPaise("33.33"), 3_333);
  assert.equal(amountToPaise(33.34), 3_334);
  assert.equal(amountToPaise("10000000000.00"), 1_000_000_000_000);
  assert.equal(amountToPaise(Number.NaN), 0);
  assert.equal(totalPaise([3_333, 3_333, 3_334]), 10_000);
});
