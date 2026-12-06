import "server-only";

import { headers } from "next/headers";

/**
 * Absolute origin of the current request, used for Supabase email redirects.
 * NEXT_PUBLIC_SITE_URL takes precedence so production always points at the
 * canonical domain even behind a proxy.
 */
export async function getBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");

  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? null;

  if (!host) return "http://localhost:3000";

  const protocol = headerStore.get("x-forwarded-proto") ?? "http";

  return `${protocol}://${host}`;
}
