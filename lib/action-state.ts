export const NOT_CONFIGURED_MESSAGE =
  "Supabase is not connected yet. Add your project keys to .env.local, then restart the dev server.";

export const SCHEMA_NOT_READY_MESSAGE =
  "The database schema is not set up yet. Apply the migrations in supabase/migrations, then try again.";

export function isMissingSchema(message: string) {
  return /could not find the function|does not exist|schema cache/i.test(message);
}

type FieldIssue = {
  path: PropertyKey[];
  message: string;
};

/** Collapse Zod issues into the `{ field: [messages] }` shape used by forms. */
export function toFieldErrors(issues: FieldIssue[]) {
  const errors: Record<string, string[]> = {};

  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] = [...(errors[key] ?? []), issue.message];
  }

  return errors;
}
