import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { safeNextPath } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(
    searchParams.get("next"),
    type === "recovery" ? "/reset-password" : "/dashboard",
  );

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/login?error=link-invalid", origin));
  }

  const supabase = await createClient();
  const isRecovery = type === "recovery" || next === "/reset-password";
  const errorRedirect = isRecovery
    ? "/reset-password?error=link-invalid"
    : "/login?error=link-invalid";

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(new URL(errorRedirect, origin));
    }

    return NextResponse.redirect(new URL(next, origin));
  }

  if (!tokenHash || !type) {
    return NextResponse.redirect(new URL(errorRedirect, origin));
  }

  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });

  if (error) {
    return NextResponse.redirect(new URL(errorRedirect, origin));
  }

  return NextResponse.redirect(new URL(next, origin));
}
