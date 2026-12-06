/**
 * Reads the public Supabase configuration.
 *
 * Both the legacy anon key and the newer publishable key are accepted so the
 * project keeps working after a Supabase key rotation. Never reference a
 * service-role key here: this module is shared with the browser.
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return null;

  return { url, key };
}

export function isSupabaseConfigured() {
  return getSupabaseEnv() !== null;
}
