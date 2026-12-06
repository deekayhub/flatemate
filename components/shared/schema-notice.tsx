import { DatabaseZap } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Shown when Supabase is connected but the migration has not been applied.
 * Without it the app would look broken instead of explaining the one-time
 * database setup step.
 */
export function SchemaNotice() {
  return (
    <div className="space-y-4">
      <Alert variant="warning">
        <AlertTitle className="flex items-center gap-2">
          <DatabaseZap className="size-4" aria-hidden />
          Database setup required
        </AlertTitle>
        <AlertDescription>
          Supabase is connected, but the FlatMate tables are missing. Apply the
          migrations in
          <code className="mx-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
            supabase/migrations
          </code>
          before creating rooms or invitations.
        </AlertDescription>
      </Alert>

      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/60 p-4 text-xs leading-6">
        <code>{`npx supabase link --project-ref <project-ref>
npx supabase db push`}</code>
      </pre>

      <p className="text-xs leading-5 text-muted-foreground">
        Alternatively, paste each migration file into the Supabase SQL editor
        in filename order, then reload this page.
      </p>
    </div>
  );
}
