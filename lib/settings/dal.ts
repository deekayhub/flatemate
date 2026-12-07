import "server-only";

import { cache } from "react";

import { getCurrentUser, getUserDisplayName } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export type CurrentProfile = {
  user: {
    id: string;
    email: string;
    name: string;
  };
  profile: Pick<Profile, "id" | "full_name" | "avatar_url">;
};

/**
 * The signed-in user's profile row. Falls back to auth metadata when a profile
 * row is missing so settings still render for legacy accounts.
 */
export const getCurrentProfile = cache(
  async (): Promise<CurrentProfile | null> => {
    const user = await getCurrentUser();

    if (!user) return null;

    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    const name =
      data?.full_name?.trim() || getUserDisplayName(user);

    return {
      user: {
        id: user.id,
        email: user.email ?? "",
        name,
      },
      profile: {
        id: user.id,
        full_name: name,
        avatar_url: data?.avatar_url ?? null,
      },
    };
  },
);
