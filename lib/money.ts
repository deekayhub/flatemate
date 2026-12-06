// Money helpers. Amounts are entered and compared in integer paise so split
// totals are exact; PostgreSQL stores the final value as numeric(12, 2).
const amountPattern = /^\d{1,10}(\.\d{1,2})?$/;

/** Parse a rupee string such as "1,000.50" (without commas) into integer paise. */
export function parsePaise(value: string): number | null {
  const trimmed = value.trim();

  if (!amountPattern.test(trimmed)) return null;

  const [whole, fraction = ""] = trimmed.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  return Number.isSafeInteger(paise) ? paise : null;
}

/** Format integer paise as a decimal string accepted by the database. */
export function paiseToAmount(paise: number) {
  const whole = Math.trunc(paise / 100);
  const fraction = Math.abs(paise % 100);

  return `${whole}.${String(fraction).padStart(2, "0")}`;
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format a numeric amount from the database for display. */
export function formatAmount(value: number | string) {
  const amount = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(amount)) return "—";

  return currencyFormatter.format(amount);
}

export type EqualShare = {
  userId: string;
  sharePaise: number;
};

/**
 * Divide an amount in paise equally, assigning the leftover paise one at a
 * time in member-id order. The database uses the same ordering, so previews
 * match the stored splits exactly.
 */
export function splitEqually(
  amountPaise: number,
  userIds: string[],
): EqualShare[] {
  const ids = [...new Set(userIds)].sort();

  if (ids.length === 0 || amountPaise <= 0) return [];

  const base = Math.floor(amountPaise / ids.length);
  const remainder = amountPaise % ids.length;

  return ids.map((userId, index) => ({
    userId,
    sharePaise: base + (index < remainder ? 1 : 0),
  }));
}
