import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";

import { getCurrentUser, requireUser } from "@/lib/auth/dal";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { invitationTokenSchema } from "@/lib/validations/room";
import type {
  ExpenseCycle,
  InvitationPreview,
  Profile,
  Room,
  RoomInvitation,
  RoomMember,
} from "@/types/database";

export type RoomWithRole = Room & {
  role: RoomMember["role"];
  joined_at: string;
};

export type RoomMemberWithProfile = RoomMember & {
  profile: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string) {
  return uuidPattern.test(value);
}

/** Whether the application tables exist in the connected Supabase project. */
export const isDatabaseReady = cache(async () => {
  if (!isSupabaseConfigured()) return false;

  const supabase = await createClient();
  const { error } = await supabase
    .from("expense_categories")
    .select("id")
    .limit(1);

  return !error;
});

/** Every active room the signed-in user belongs to, in join order. */
export const getRoomsForUser = cache(async (): Promise<RoomWithRole[]> => {
  if (!isSupabaseConfigured()) return [];

  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();
  const { data: memberships, error } = await supabase
    .from("room_members")
    .select("room_id, role, joined_at")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: true });

  if (error || !memberships?.length) return [];

  const { data: rooms, error: roomsError } = await supabase
    .from("rooms")
    .select("*")
    .in(
      "id",
      memberships.map((membership) => membership.room_id),
    )
    .eq("status", "active");

  if (roomsError || !rooms?.length) return [];

  const roomsById = new Map(rooms.map((room) => [room.id, room]));

  return memberships.flatMap((membership) => {
    const room = roomsById.get(membership.room_id);

    return room
      ? [{ ...room, role: membership.role, joined_at: membership.joined_at }]
      : [];
  });
});

/** Room plus the caller's active membership. Redirects when not signed in. */
export const getRoomAccess = cache(async (roomId: string) => {
  const user = await requireUser();

  if (!isUuid(roomId)) notFound();

  const supabase = await createClient();
  const { data: room, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .maybeSingle();

  if (error || !room) notFound();

  const { data: membership } = await supabase
    .from("room_members")
    .select("*")
    .eq("room_id", roomId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) notFound();

  return { user, room, membership };
});

export const getRoomMembers = cache(
  async (roomId: string): Promise<RoomMemberWithProfile[]> => {
    const supabase = await createClient();
    const { data: members, error } = await supabase
      .from("room_members")
      .select("*")
      .eq("room_id", roomId)
      .order("joined_at", { ascending: true });

    if (error || !members?.length) return [];

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in(
        "id",
        members.map((member) => member.user_id),
      );

    const profilesById = new Map(
      (profiles ?? []).map((profile) => [profile.id, profile]),
    );

    return members.map((member) => ({
      ...member,
      profile: profilesById.get(member.user_id) ?? null,
    }));
  },
);

export const getActiveCycle = cache(
  async (roomId: string): Promise<ExpenseCycle | null> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("expense_cycles")
      .select("*")
      .eq("room_id", roomId)
      .eq("status", "active")
      .maybeSingle();

    return data ?? null;
  },
);

export const getActiveInvitations = cache(
  async (roomId: string): Promise<RoomInvitation[]> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("room_invitations")
      .select("*")
      .eq("room_id", roomId)
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    return data ?? [];
  },
);

/**
 * Public, token-gated preview for `/invite/[token]`. Runs as an anonymous
 * caller and returns only display-safe room information.
 */
export const getInvitationPreview = cache(
  async (token: string): Promise<InvitationPreview | null> => {
    if (!isSupabaseConfigured()) return null;

    const parsed = invitationTokenSchema.safeParse(token);
    if (!parsed.success) return null;

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_invitation_preview", {
      p_token: parsed.data,
    });

    if (error || !data?.length) return null;

    return data[0];
  },
);
