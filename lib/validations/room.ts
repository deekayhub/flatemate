import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");

export const createRoomSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a room name.")
      .max(80, "Room name must be 80 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(500, "Description must be 500 characters or fewer.")
      .optional(),
    maxMembers: z.coerce
      .number()
      .int()
      .min(2, "A room needs at least 2 members.")
      .max(20, "A room can have at most 20 members."),
    cycleName: z
      .string()
      .trim()
      .max(60, "Cycle name must be 60 characters or fewer.")
      .optional(),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine((data) => data.startDate <= data.endDate, {
    path: ["endDate"],
    message: "End date must be on or after the start date.",
  });

export const roomIdSchema = z.string().uuid("Choose a valid room.");
export const memberIdSchema = z.string().uuid("Choose a valid member.");
export const invitationIdSchema = z.string().uuid("Choose a valid invitation.");
export const invitationTokenSchema = z
  .string()
  .min(20, "Invitation link is invalid.")
  .max(200, "Invitation link is invalid.");

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
