import { AlertTriangle } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Shown when the public Supabase environment variables are missing, so the
 * app fails with instructions instead of a stack trace.
 */
function SetupNotice() {
  return (
    <div className="space-y-4">
      <Alert variant="warning">
        <AlertTitle className="flex items-center gap-2">
          <AlertTriangle className="size-4" aria-hidden />
          Supabase is not connected
        </AlertTitle>
        <AlertDescription>
          Authentication needs a Supabase project. Add these variables to
          <code className="mx-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
            .env.local
          </code>
          and restart the dev server.
        </AlertDescription>
      </Alert>

      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/60 p-4 text-xs leading-6">
        <code>{`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>`}</code>
      </pre>

      <p className="text-xs leading-5 text-muted-foreground">
        In Supabase, enable Email auth and add
        <code className="mx-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
          http://localhost:3000/auth/confirm
        </code>
        as an allowed redirect URL for local development.
      </p>
    </div>
  );
}

export { SetupNotice };
