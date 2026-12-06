# FlatMate

A private shared-expense manager for flatmates. FlatMate helps a small group of people living together record household expenses, split costs equally or by custom amounts, see who owes whom in real time, and settle balances without spreadsheets or messy chat threads.

Built for 3–4 flatmates, with a data model that supports multiple rooms and users.

## Documentation

The product and design specifications live in the `docs` folder:

- **[Product Requirements Document (PRD)](./docs/PRD.md)** — goals, scope, roles and permissions, functional requirements, database schema, RLS rules, routes, API design, and the phased implementation plan.
- **[Design System & UI/UX Guidelines](./docs/DESIGN.md)** — visual direction, color and typography tokens, component standards, screen-by-screen requirements, responsive behavior, accessibility, and wireframes.

## Features (MVP)

- **Authentication** — sign up, sign in, sign out, password reset, protected routes.
- **Rooms** — create a room, invite flatmates, manage members and roles.
- **Invitations** — secure, expiring invite links with room-capacity checks.
- **Expense cycles** — custom date ranges, one active cycle per room, read-only closed cycles.
- **Expenses** — add, edit, delete, filter and search; equal and custom splits with exact paise rounding.
- **Balances** — total paid, share, net balance, and member-wise summaries that always sum to zero.
- **Settlements** — deterministic suggested transfers plus a manual submit → confirm/reject workflow.
- **Dashboard** — cycle summary cards, recent expenses, member balances, and category breakdown.
- **Real-time updates** — room members see expense and settlement changes without refreshing.

### Out of scope for MVP

Payment gateways/UPI collection, bank linking, receipt OCR, push notifications, recurring expenses, multi-currency, native mobile apps, and SaaS billing.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js (App Router) + TypeScript |
| UI | Tailwind CSS + shadcn/ui, Lucide icons, Geist Sans |
| Auth | Supabase Auth |
| Database | Supabase PostgreSQL |
| Authorization | PostgreSQL Row Level Security (RLS) |
| Realtime | Supabase Realtime |
| Validation | Zod + React Hook Form |
| Charts | Recharts (optional) |
| Hosting | Vercel |

Money is stored and calculated with exact decimal/paise arithmetic — never floating point.

## Getting Started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The page reloads as you edit files.

Other scripts:

```bash
npm run build   # production build
npm run start   # run the production build
npm run lint    # lint the codebase
npm run test:unit # test the paise balance engine
npm run test:db # apply migrations to an in-memory Postgres and test RLS
```

### Environment Variables

Copy `.env.example` to `.env.local` and add your Supabase project values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
# NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

Never put a Supabase service-role/secret key in a `NEXT_PUBLIC_` variable. See [PRD §15](./docs/PRD.md#15-environment-variables) for details.

### Database Setup

The schema, RLS policies and security-definer functions live in `supabase/migrations/`. Apply them to a fresh Supabase project with the Supabase CLI:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Or paste each migration file into the Supabase SQL editor in filename order. The migrations create:

- profiles, rooms, memberships, invitations, cycles, expenses and settlements
- row-level security for every private table
- `create_room`, `accept_invitation`, `get_invitation_preview`, `create_expense_cycle` and `close_expense_cycle` functions
- `create_expense`, `update_expense` and `delete_expense` functions that validate input and write the expense and its splits atomically, with exact paise rounding
- the default expense categories

In Supabase Auth, set the Site URL to your local or production origin and add these redirect URLs:

```text
http://localhost:3000/auth/confirm
http://localhost:3000/auth/callback
```

Replace the origin with your production domain when deploying. `npm run test:db` exercises the migrations and RLS against an in-memory Postgres instance and is a fast check before pushing.

### Balance Calculation

Balances are derived from authoritative database rows on every request — never from browser state or a stored total. `lib/balances/engine.ts` converts amounts to integer paise once, then aggregates each member's paid total, expense share, opening balance, and confirmed settlement payments. `paid - share` produces a net position; the engine asserts the room-wide total is zero and derives deterministic suggested transfers with a greedy debtor-to-creditor match.

Only confirmed settlement payments affect balances. Submitted or rejected payments never do. Suggested transfers are read-only and do not move money by themselves. Run `npm run test:unit` to exercise rounding, payer-excluded splits, carry-forward, confirmed settlements, zero-sum guarantees, and tie-breaking.

## Project Structure

```text
flatmate/
├── app/                  # Next.js App Router pages and layouts
│   ├── (auth)/           # Login, register, password reset
│   ├── (dashboard)/      # Protected room shell, rooms, cycles, expenses, balances, members
│   ├── auth/             # Supabase confirm/callback route handlers
│   └── invite/[token]/   # Public invitation preview and acceptance
├── components/           # UI primitives, auth, layout and room components
├── lib/                  # Supabase clients, auth/room actions and data access
├── docs/
│   ├── PRD.md            # Product requirements
│   └── DESIGN.md         # Design system and UI/UX guidelines
├── supabase/migrations/  # Database schema, RLS and functions
├── scripts/              # Database validation script
├── types/database.ts     # Typed Supabase schema
└── README.md
```

The full target structure (features, components, lib, hooks, types) is described in [PRD §9](./docs/PRD.md#9-suggested-project-structure).

## Implementation Roadmap

The build follows the phases in [PRD §11](./docs/PRD.md#11-implementation-plan):

1. Project foundation (Next.js, Tailwind, Supabase, auth)
2. Database and security foundation (schema, constraints, RLS)
3. Room and invitation management
4. Expense cycles
5. Expense management
6. Financial engine (balances, rounding, settlement suggestions)
7. Manual settlements
8. Dashboard and real-time updates
9. QA and deployment

**Recommended first milestone:** authentication, room creation, invitation acceptance, database schema, and RLS. Room access and data isolation must be secure before building the full dashboard.

## References

- [Product Requirements Document](./docs/PRD.md)
- [Design System & UI/UX Guidelines](./docs/DESIGN.md)
- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [shadcn/ui Documentation](https://ui.shadcn.com)
