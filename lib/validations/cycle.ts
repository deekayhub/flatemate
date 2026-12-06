import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");

export const createCycleSchema = z
  .object({
    roomId: z.string().uuid("Choose a valid room."),
    name: z
      .string()
      .trim()
      .min(1, "Enter a cycle name.")
      .max(60, "Cycle name must be 60 characters or fewer."),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine((data) => data.startDate <= data.endDate, {
    path: ["endDate"],
    message: "End date must be on or after the start date.",
  });

export const closeCycleSchema = z.object({
  roomId: z.string().uuid("Choose a valid room."),
  cycleId: z.string().uuid("Choose a valid cycle."),
});

export type CreateCycleInput = z.infer<typeof createCycleSchema>;
