import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Handles the PKCE code exchange for OAuth and magic-link redirects. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  const errorRedirect =
    next === "/reset-password"
      ? "/reset-password?error=link-invalid"
      : "/login?error=link-invalid";

  if (!isSupabaseConfigured() || !code) {
    return NextResponse.redirect(new URL(errorRedirect, origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL(errorRedirect, origin));
  }

  return NextResponse.redirect(new URL(next, origin));
}
