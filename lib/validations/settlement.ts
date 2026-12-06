import { z } from "zod";

import { parsePaise } from "@/lib/money";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid payment date.");

const amountString = z
  .string()
  .trim()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Enter an amount with at most two decimal places.",
  );

export const submitSettlementSchema = z
  .object({
    roomId: z.string().uuid("Choose a valid room."),
    cycleId: z.string().uuid("Choose a valid cycle."),
    toUserId: z.string().uuid("Choose who receives this payment."),
    amount: amountString,
    paymentDate: isoDate,
    note: z
      .string()
      .trim()
      .max(300, "Note must be 300 characters or fewer.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    const amountPaise = parsePaise(data.amount);

    if (amountPaise === null || amountPaise <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: "Amount must be greater than zero.",
      });
    }
  });

export const settlementDecisionSchema = z.object({
  roomId: z.string().uuid("Choose a valid room."),
  cycleId: z.string().uuid("Choose a valid cycle."),
  paymentId: z.string().uuid("Choose a valid payment."),
});

export type SubmitSettlementInput = z.infer<typeof submitSettlementSchema>;
export type SettlementDecisionInput = z.infer<typeof settlementDecisionSchema>;
