export type AuthActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialAuthState: AuthActionState = { status: "idle" };

/** Prevents open redirects through the `next` query parameter. */
export function safeNextPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string" || value.length === 0) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;

  return value;
}
