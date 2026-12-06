# QA Checklist and Results

Last updated: 6 Dec 2026

## Automated checks

| Command | Scope | Result |
| --- | --- | --- |
| `npx tsc --noEmit` | TypeScript | Pass |
| `npm run lint` | ESLint | Pass |
| `npm run test:unit` | Integer-paise balance engine, rounding, carry-forward, settlements | 14/14 pass |
| `npm run test:db` | Migrations, constraints, RLS, RPCs, invitations, expenses, settlements | All checks pass |
| `npm run test:smoke` | Public routes and unauthenticated redirects against a running server | 19/19 pass |
| `npm run build` | Production Next.js build | Pass |

The database suite runs every migration against an in-memory Postgres instance
with a Supabase `auth` shim. It switches the session between four user IDs:
owner, member, third member and non-member. This exercises RLS and
security-definer authorization without creating accounts on the remote project.

### Database scenarios covered

- Signup trigger creates a profile; system categories are seeded.
- Room creation, membership isolation, and non-member read denial.
- Invitation preview, invalid, expired, revoked, exhausted, and full-room
  states.
- Room capacity enforcement and owner-only invitation creation.
- Cycle creation, overlap rejection, one-active-cycle rule, closure, and
  read-only closed cycles.
- Equal and custom splits, paise rounding, invalid totals, duplicate/non-member
  participants, and date-outside-cycle rejection.
- Expense create/update/delete through RPCs; direct table writes rejected;
  soft delete; creator/payer permissions; confirmed settlements blocking edits.
- Balance aggregation and `cycle_member_remaining` matching the ledger.
- Partial settlement payments, pending-vs-confirmed balances, overpayment
  rejection, idempotent confirmation, rejection history, and duplicate-pending
  protection.
- Live-balance overpayment guard at confirmation time.

## Manual QA checklist

These require two or more real signed-in accounts and a public deployment.
They are intentionally not run against the remote project yet because no test
accounts or test data were created there.

### Authentication

- [ ] Register a new account and receive the confirmation email.
- [ ] Confirm the email and sign in.
- [ ] Request a password reset and complete it.
- [ ] Sign out and confirm protected routes redirect to `/login`.
- [ ] Confirm invalid confirmation/reset links show the friendly error state.

### Rooms and invitations

- [ ] Owner creates a room with a custom member limit.
- [ ] Owner copies an invitation and a second account joins.
- [ ] Expired, revoked, exhausted, and full-room links show clear states.
- [ ] Non-members cannot open `/rooms/<id>` or any nested room route.
- [ ] Owner deactivates a member; historical expenses remain readable.
- [ ] Deactivated member can rejoin through a fresh invitation.

### Expenses

- [ ] Equal split for 2, 3 and 4 members.
- [ ] Custom split must equal the expense total.
- [ ] Payer can be excluded from the split.
- [ ] Expense date is constrained to the active cycle.
- [ ] Creator/payer can edit and soft-delete; other members cannot.
- [ ] Closed cycles and confirmed-settlement cycles are read-only.
- [ ] Edited and deleted expenses update list, dashboard and balances.

### Balances and settlements

- [ ] Paid, share and net balances match the expense list.
- [ ] Suggested transfers settle every balance.
- [ ] Payer submits a full payment; receiver confirms; balances update once.
- [ ] Partial payment accumulates correctly.
- [ ] Receiver rejects a payment; balances do not change; history remains.
- [ ] Payer cannot confirm/reject their own payment.
- [ ] Overpayment and duplicate pending submissions are blocked.
- [ ] Pending payments block cycle closure.

### Dashboard and realtime

- [ ] Two accounts see the same dashboard totals.
- [ ] Adding an expense in one session refreshes the other dashboard.
- [ ] Cycle/member/settlement changes refresh the dashboard.
- [ ] Reconnect after losing network and verify the dashboard catches up.
- [ ] Return to a background tab and verify the page refreshes.
- [ ] Empty room shows honest empty states, not fake charts.
- [ ] Category and trend charts hide when there is insufficient data.

## Responsive audit

The layout uses Tailwind defaults: below `640px` (mobile), `640px` (tablet),
`1024px` (desktop) and `1280px` (wide desktop).

- Shell navigation switches from a sidebar to a horizontal scrolling nav below
  `lg`; the top bar keeps the room switcher and account controls reachable.
- Dashboard summary cards stack on mobile, use two columns on tablet and four
  on wide desktop.
- The recent-expenses card and secondary column stack below `lg`.
- Member summary rows stack on mobile and become a three-column row on `sm`.
- Charts scroll inside their own card rather than widening the page.
- Buttons, selects and inputs use the existing 36–40px control sizes with
  full-width forms on mobile.
- Tables on the balances page switch to cards below `md`.

Visual verification on real devices is still pending because it requires a
signed-in production session.

## Realtime audit

- Subscriptions are created in a client component scoped to the active room.
- Changes are treated as a signal only; the page re-reads authoritative data
  with `router.refresh()`.
- Refreshes are debounced so one write does not cause a refresh storm.
- Reconnect, `online`, and tab-visibility events trigger a refresh.
- The indicator shows `Live`, `Reconnecting` or `Connecting`.
- Realtime does not bypass authorization: the tables remain protected by RLS,
  and the dashboard data is re-fetched through the normal server client.

## Deployment checks

- [x] All migrations applied to the remote Supabase project.
- [x] Realtime publication contains the expected tables.
- [x] Public auth pages render against the remote Supabase project locally.
- [x] Protected routes redirect unauthenticated visitors.
- [x] Unauthenticated smoke test passes locally.
- [ ] Public production URL assigned and deployment protection disabled.
- [ ] Supabase Auth Site URL updated to the public production URL.
- [ ] Production SMTP configured.
- [ ] Smoke test run against production.
- [ ] Manual two-account QA completed.

## Known limitations

- The current Vercel deployment is SSO-protected, so Supabase email links cannot
  land on it. See [DEPLOYMENT.md](./DEPLOYMENT.md).
- Supabase's built-in email sender is rate-limited; custom SMTP is required for
  a real household rollout.
- No automated browser/visual regression suite is configured yet. The smoke
  test covers HTTP status and content, not pixel layout.
- Phase 9 manual multi-account testing is deferred by the project decision not
  to create test accounts or data on the production project.
