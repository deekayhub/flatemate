# Deployment and Operations

FlatMate runs as a Next.js app on Vercel with Supabase Auth, Postgres, RLS and
Realtime. This document covers the production setup, smoke testing, and the
backup/export approach.

## Current status (6 Dec 2026)

| Item | Status |
| --- | --- |
| Supabase project | `flatmate` (`tqnscnfidjwlfhylduyd`, `ap-northeast-1`) |
| Migrations | All six applied and matched locally and remotely |
| Realtime publication | `rooms`, `room_members`, `expense_cycles`, `expenses`, `expense_splits`, `opening_balances`, `settlements`, `settlement_payments` |
| Vercel | A preview deployment exists, but it is protected by Vercel Authentication (SSO) |
| Supabase Auth Site URL | Currently points at the protected preview alias |
| Production domain | Not configured yet |
| Auth email | Supabase built-in sender with confirmations enabled and a 1-minute send interval |
| Physical backups / PITR | Not enabled; no physical backups listed |
| Test accounts on production | None created, by choice |

The preview deployment is **not production-ready** yet:

1. Vercel Authentication redirects visitors to `vercel.com/sso-api`.
2. Supabase email links therefore cannot land on a public page.
3. The built-in auth mailer is rate-limited and not suitable for real users.

The remaining work is an access/domain decision, not an application-code change:
disable deployment protection or connect a public production domain, then point
Supabase Auth at that origin and smoke-test it.

## Environment variables

Set these in Vercel for Production, Preview and Development:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
NEXT_PUBLIC_SITE_URL=https://your-production-domain.example
```

Rules:

- `NEXT_PUBLIC_SITE_URL` must be the canonical public origin, with no trailing
  slash. It is used for Supabase email redirects, so a protected preview URL
  must never be used here.
- Never add a service-role/secret key to a `NEXT_PUBLIC_` variable.
- `.env.local` is git-ignored. Keep production values in Vercel, not in the
  repository.
- The publishable key (`sb_publishable_...`) is accepted by
  `lib/supabase/env.ts` alongside the legacy anon key.

## Supabase setup

Link and apply migrations:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
npx supabase migration list --remote
```

After a schema change, always confirm the remote/static RPC cache exposes the
new functions and that the Realtime publication still contains the tables the
dashboard subscribes to:

```sql
select tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
order by tablename;
```

### Auth URLs

In Supabase Dashboard → Authentication → URL Configuration:

- **Site URL**: `https://your-production-domain.example`
- **Redirect URLs**:
  - `https://your-production-domain.example/auth/confirm`
  - `https://your-production-domain.example/auth/callback`
  - `http://localhost:3000/auth/confirm` (local development)
  - `http://localhost:3000/auth/callback` (local development)

The app uses `/auth/confirm` for signup confirmation and password reset, and
`/auth/callback` for PKCE code exchange.

Inspect remote settings without changing them:

```bash
npx supabase config diff
```

`supabase config pull` writes the remote settings into `supabase/config.jsonc`.
Be careful with `supabase config push`: the checked-in local file is configured
for `http://127.0.0.1:3000`, so pushing it blindly would overwrite production
Auth settings. Pull first, edit the production values deliberately, then push.

### Email delivery

The built-in Supabase mailer is intended for testing:

- it has a low hourly quota;
- it can return `429 over_email_send_rate_limit`;
- it may land in spam.

Before inviting real flatmates, configure a production SMTP provider under
Authentication → Email, and keep `enable_confirmations` enabled. For a private
MVP, an allow-list of project members is also acceptable if open registration
is not desired.

## Vercel deployment

1. Import `deekayhub/flatemate` into Vercel, or link an existing project.
2. Framework preset: Next.js.
3. Install command: `npm install`.
4. Build command: `npm run build`.
5. Add the three required environment variables for Production.
6. Deploy the `main` branch.
7. Assign a public production domain.
8. Disable Vercel Authentication for the production environment, or use an
   automation bypass secret for smoke tests only. A preview URL protected by
   SSO is not a public app.
9. Update Supabase Auth Site URL and redirect URLs to the public domain.
10. Run the smoke test and the manual checklist in [QA.md](./QA.md).

### Smoke test

The unauthenticated smoke test covers the public auth pages and protected-route
redirects:

```bash
npm run test:smoke -- https://your-production-domain.example
```

If deployment protection is still enabled, pass a bypass secret:

```bash
VERCEL_AUTOMATION_BYPASS_SECRET=... npm run test:smoke -- https://your-production-domain.example
```

Expected: 19/19 checks pass.

## Backups and exports

Current project state: `pitr_enabled: false` and no physical backups listed.
Free projects should therefore be treated as having **no managed backup** until
a plan with backups/PITR is enabled.

### Recommended production policy

1. Enable the Supabase plan that includes daily backups. Enable PITR if the
   household relies on the ledger.
2. Take a weekly logical export and keep it for at least 30 days.
3. Encrypt exports at rest and store them outside the repository and outside
   the Supabase project.
4. Test a restore into a staging project at least once per quarter.
5. Never commit a dump: `*.dump`, `*.sql.gz` and `backups/` are operational
   artifacts, not source.

### Logical export

Using the Supabase CLI (schema + data for the app schema):

```bash
npx supabase db dump --remote --schema public --file backups/flatmate-schema.sql
npx supabase db dump --remote --data-only --schema public --use-copy \
  --file backups/flatmate-data.sql
```

Using `pg_dump` with a direct/session-pooler connection string kept in a
server-side environment variable:

```bash
pg_dump "$SUPABASE_DB_URL" \
  --schema=public \
  --no-owner \
  --no-privileges \
  --format=custom \
  --file=backups/flatmate-$(date +%Y%m%d).dump
```

Restore drill into a staging project:

```bash
pg_restore --schema=public --no-owner --no-privileges \
  --dbname "$STAGING_DATABASE_URL" backups/flatmate-YYYYMMDD.dump
```

### Table-level exports

For a quick household export, Supabase Studio → Table Editor → Export as CSV
works per table. Export in dependency order (rooms, members, cycles, expenses,
splits, settlements, payments) or use the logical dump above. Auth users live in
the `auth` schema and contain credentials; export them only through supported
Supabase tooling and never share that file.

### Physical backups / PITR

```bash
npx supabase backups list
npx supabase backups restore --timestamp <unix-seconds>
```

Restores are destructive and require explicit confirmation. Always verify the
timestamp and take a logical export first.

## Security checklist

- RLS is enabled on every private table.
- Financial writes go through security-definer RPCs; direct table writes are
  revoked.
- Realtime is publication-based, and RLS still limits delivered rows.
- No service-role key is referenced in browser code or `NEXT_PUBLIC_` variables.
- Invitation tokens are stored only as SHA-256 hashes.
- The smoke test and QA checklist are run after every production deployment.
