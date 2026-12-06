"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/dal";
import { getBaseUrl } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  createRoomSchema,
  invitationIdSchema,
  memberIdSchema,
  roomIdSchema,
} from "@/lib/validations/room";
import type { RoomActionState } from "@/lib/rooms/types";

const NOT_CONFIGURED =
  "Supabase is not connected yet. Add your project keys to .env.local, then restart the dev server.";

const SCHEMA_NOT_READY =
  "The database schema is not set up yet. Apply the migrations in supabase/migrations, then try again.";

function isMissingSchema(message: string) {
  return /could not find the function|does not exist|schema cache/i.test(message);
}

function fieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): RoomActionState["fieldErrors"] {
  const errors: Record<string, string[]> = {};

  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] = [...(errors[key] ?? []), issue.message];
  }

  return errors;
}

function friendlyRoomError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) {
    return SCHEMA_NOT_READY;
  }
  if (normalized.includes("not authenticated")) {
    return "Your session expired. Sign in again and retry.";
  }
  if (normalized.includes("room name must be")) {
    return "Choose a room name between 1 and 80 characters.";
  }
  if (normalized.includes("member limit must be")) {
    return "Choose a member limit between 2 and 20.";
  }
  if (normalized.includes("cycle start date")) {
    return "The cycle end date must be on or after the start date.";
  }

  return "Could not create the room. Check the details and try again.";
}

function friendlyInvitationError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) {
    return SCHEMA_NOT_READY;
  }
  if (normalized.includes("expired")) {
    return "This invitation has expired. Ask the room owner for a new link.";
  }
  if (normalized.includes("full")) {
    return "This room is already full.";
  }
  if (normalized.includes("no longer active") || normalized.includes("invalid")) {
    return "This invitation is invalid or has been revoked.";
  }
  if (normalized.includes("not authenticated")) {
    return "Sign in again before joining a room.";
  }

  return "Could not join the room. Ask the owner for a fresh invitation.";
}

export async function createRoom(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED };
  }

  const parsed = createRoomSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    maxMembers: formData.get("maxMembers"),
    cycleName: formData.get("cycleName"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_room", {
    p_name: parsed.data.name,
    p_description: parsed.data.description || null,
    p_max_members: parsed.data.maxMembers,
    p_cycle_name: parsed.data.cycleName || null,
    p_start_date: parsed.data.startDate,
    p_end_date: parsed.data.endDate,
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyRoomError(error?.message ?? ""),
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/rooms", "layout");
  redirect(`/rooms/${data}`);
}

export async function createInvitation(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED };
  }

  const parsedRoom = roomIdSchema.safeParse(formData.get("roomId"));
  if (!parsedRoom.success) {
    return { status: "error", message: "Choose a valid room." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in again to invite members." };
  }

  const supabase = await createClient();
  const { data: room } = await supabase
    .from("rooms")
    .select("id, owner_id, status")
    .eq("id", parsedRoom.data)
    .maybeSingle();

  if (!room || room.owner_id !== user.id) {
    return { status: "error", message: "Only the room owner can invite members." };
  }
  if (room.status !== "active") {
    return { status: "error", message: "This room is archived." };
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data: invitation, error } = await supabase
    .from("room_invitations")
    .insert({
      room_id: room.id,
      token_hash: tokenHash,
      created_by: user.id,
      expires_at: expiresAt,
      max_uses: null,
    })
    .select("id, expires_at")
    .single();

  if (error || !invitation) {
    return {
      status: "error",
      message: isMissingSchema(error?.message ?? "")
        ? SCHEMA_NOT_READY
        : "Could not create an invitation. Try again.",
    };
  }

  const baseUrl = await getBaseUrl();
  revalidatePath(`/rooms/${room.id}/members`);

  return {
    status: "success",
    message: "Invitation link created. Copy it now — it is not stored in plain text.",
    invitation: {
      id: invitation.id,
      url: `${baseUrl}/invite/${token}`,
      expiresAt: invitation.expires_at,
    },
  };
}

export async function revokeInvitation(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED };
  }

  const parsedInvitation = invitationIdSchema.safeParse(
    formData.get("invitationId"),
  );
  const parsedRoom = roomIdSchema.safeParse(formData.get("roomId"));

  if (!parsedInvitation.success || !parsedRoom.success) {
    return { status: "error", message: "Choose a valid invitation." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("room_invitations")
    .update({ status: "revoked" })
    .eq("id", parsedInvitation.data)
    .eq("room_id", parsedRoom.data)
    .eq("status", "active")
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message: "Only the room owner can revoke this invitation.",
    };
  }

  revalidatePath(`/rooms/${parsedRoom.data}/members`);

  return { status: "success", message: "Invitation revoked." };
}

export async function deactivateMember(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED };
  }

  const parsedRoom = roomIdSchema.safeParse(formData.get("roomId"));
  const parsedMember = memberIdSchema.safeParse(formData.get("memberId"));

  if (!parsedRoom.success || !parsedMember.success) {
    return { status: "error", message: "Choose a valid member." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("room_members")
    .update({ status: "inactive", left_at: new Date().toISOString() })
    .eq("room_id", parsedRoom.data)
    .eq("user_id", parsedMember.data)
    .eq("role", "member")
    .eq("status", "active")
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message:
        "Could not remove this member. Only the owner can remove active members.",
    };
  }

  revalidatePath(`/rooms/${parsedRoom.data}/members`);
  revalidatePath(`/rooms/${parsedRoom.data}`);

  return {
    status: "success",
    message:
      "Member deactivated. Their past expenses and settlements are preserved.",
  };
}

export async function acceptInvitation(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED };
  }

  const token = formData.get("token");
  if (typeof token !== "string" || token.length < 20) {
    return { status: "error", message: "This invitation link is invalid." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      status: "error",
      message: "Sign in or create an account before joining this room.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", {
    p_token: token,
  });

  if (error || !data) {
    return {
      status: "error",
      message: friendlyInvitationError(error?.message ?? ""),
    };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/rooms/${data}`, "layout");
  redirect(`/rooms/${data}`);
}
