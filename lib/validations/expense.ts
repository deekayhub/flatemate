import { z } from "zod";

import { parsePaise } from "@/lib/money";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");

const amountString = z
  .string()
  .trim()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Enter an amount with at most two decimal places.",
  );

export const expenseFormSchema = z
  .object({
    roomId: z.string().uuid("Choose a valid room."),
    expenseId: z.string().uuid("Choose a valid expense.").optional(),
    title: z
      .string()
      .trim()
      .min(1, "Enter an expense title.")
      .max(120, "Title must be 120 characters or fewer."),
    amount: amountString,
    categoryId: z.string().uuid("Choose a category."),
    paidBy: z.string().uuid("Choose who paid."),
    expenseDate: isoDate,
    splitType: z.enum(["equal", "custom"]),
    description: z
      .string()
      .trim()
      .max(500, "Description must be 500 characters or fewer.")
      .optional(),
    participantIds: z
      .array(z.string().uuid("Choose a valid member."))
      .min(1, "Select at least one member to split with.")
      .max(20, "Select at most 20 members."),
    shares: z.record(z.string(), z.string()).optional(),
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

    if (new Set(data.participantIds).size !== data.participantIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["participantIds"],
        message: "Each member can appear only once.",
      });
    }

    if (amountPaise === null || data.splitType !== "custom") return;

    let total = 0;

    for (const userId of data.participantIds) {
      const share = parsePaise(data.shares?.[userId] ?? "");

      if (share === null) {
        ctx.addIssue({
          code: "custom",
          path: ["participantIds"],
          message: "Enter a valid share for every selected member.",
        });
        return;
      }

      total += share;
    }

    if (total !== amountPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["participantIds"],
        message: "Shares must add up to the expense amount exactly.",
      });
    }
  });

export const deleteExpenseSchema = z.object({
  roomId: z.string().uuid("Choose a valid room."),
  expenseId: z.string().uuid("Choose a valid expense."),
});

export type ExpenseFormInput = z.infer<typeof expenseFormSchema>;
