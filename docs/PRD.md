# FlatMate --- MVP Product Requirements Document & Implementation Plan

**Version:** 1.0\
**Status:** Development-ready MVP specification\
**Platform:** Responsive web application\
**Primary users:** 3--4 flatmates\
**Currency:** INR (₹)\
**Selected stack:** Next.js + Supabase + Vercel

------------------------------------------------------------------------

## 1. Product Overview

FlatMate is a private shared-expense management application for a small
group of people living together. Members join a common room, record
household expenses, split costs equally or by custom amounts, view
balances in real time, and settle outstanding amounts manually.

The MVP is intended for one flat with 3--4 members, but the data model
should support multiple rooms and users without requiring a redesign.

### 1.1 Product goals

-   Replace manual calculations, spreadsheets, and expense messages.
-   Make it easy for any room member to add an expense.
-   Show each member how much they paid, how much they owe as their
    share, and their net balance.
-   Calculate settlement suggestions accurately.
-   Preserve expense-cycle and settlement history.
-   Keep the app inexpensive and straightforward to deploy and maintain.

### 1.2 Non-goals for MVP

Do not build these in the first release:

-   Payment gateway or automatic UPI collection.
-   Bank account linking or transaction imports.
-   OCR or receipt scanning.
-   Push notifications or WhatsApp integration.
-   Recurring expense automation.
-   Multi-currency support.
-   Native Android/iOS applications.
-   Public marketplace or SaaS billing.
-   Advanced accounting or tax features.

------------------------------------------------------------------------

## 2. Technology Decisions

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Web framework           Next.js (App Router)    Pages, layouts, server
                                                  rendering, route
                                                  handlers

  Language                TypeScript              Type safety

  UI                      Tailwind CSS +          Responsive interface
                          shadcn/ui               and components

  Authentication          Supabase Auth           Registration, login,
                                                  sessions, password
                                                  reset

  Database                Supabase PostgreSQL     Relational application
                                                  data

  Authorization           PostgreSQL Row Level    Room-level data
                          Security (RLS)          isolation

  Realtime                Supabase Realtime       Expense, membership and
                                                  settlement updates

  Validation              Zod + React Hook Form   Client form validation

  Server data access      Supabase server/client  Authenticated database
                          SDK                     access

  Hosting                 Vercel                  Next.js deployment

  Charts                  Recharts (optional)     Cycle and category
                                                  summaries

  Icons                   Lucide                  Interface icons
  -----------------------------------------------------------------------

### 2.1 Supabase vs Firebase

Use **Supabase** for this project.

Reasons: - Expenses, members, splits, cycles and settlements are
relational. - PostgreSQL supports transactions, constraints, foreign
keys and precise numeric values. - SQL makes balance summaries and
reporting easier to reason about. - Supabase Auth and Realtime are
available in the same platform. - RLS can enforce room membership at the
database layer.

Firebase can also support the application, but its document-oriented
data model would make relational expense splits and settlement reporting
less natural.

### 2.2 Deployment and cost considerations

-   Vercel and Supabase both offer free tiers, subject to their current
    usage limits and policies.
-   Free tiers are not an unconditional guarantee of permanent zero
    cost.
-   Check current limits for database size, bandwidth, active users,
    Realtime usage, build minutes and project pausing before production
    use.
-   Never expose the Supabase service-role key in browser code.
-   Use environment variables in Vercel and local `.env.local`.
-   A custom domain is optional and may have separate registration
    costs.

------------------------------------------------------------------------

## 3. Users, Roles and Permissions

### 3.1 Roles

**Room Owner** - Creates the room. - Invites members. - Manages room
settings and member access. - Creates and closes expense cycles. - Can
view all room expenses, balances and settlements. - Can add expenses
like any other member.

**Room Member** - Joins using a valid invitation. - Views room expenses
and balances. - Adds expenses. - Edits or deletes their own expenses,
subject to cycle and settlement rules. - Submits settlement payments. -
Confirms or rejects payments received.

The MVP should support one owner and up to three additional members by
default. The maximum can be configurable per room.

### 3.2 Permission matrix

  Action                                         Owner   Member
  ------------------------------------ --------------- --------
  View room dashboard                              Yes      Yes
  View room expenses                               Yes      Yes
  Add expense                                      Yes      Yes
  Edit own expense                                 Yes      Yes
  Delete own expense                               Yes      Yes
  Edit another member's expense          No by default       No
  Create invitations                               Yes       No
  Remove a member                                  Yes       No
  Configure expense cycle                          Yes       No
  Close a cycle                                    Yes       No
  View balances                                    Yes      Yes
  Submit settlement                                Yes      Yes
  Confirm/reject received settlement               Yes      Yes

All permissions must be enforced server-side and through database RLS.
Hiding a button in the UI is not authorization.

------------------------------------------------------------------------

## 4. Main User Journeys

### 4.1 First-time owner

1.  Opens the application.
2.  Registers using email and password or an enabled Supabase Auth
    provider.
3.  Completes basic profile information.
4.  Creates a room with a name and member limit.
5.  Sets the first expense-cycle date range.
6.  Receives a unique invitation link/code.
7.  Shares the invitation with flatmates.
8.  Adds expenses once members have joined.

### 4.2 Invited member

1.  Opens an invitation link.
2.  Signs in or creates an account.
3.  Sees the room name, inviter and available member capacity.
4.  Accepts the invitation.
5.  Becomes an active room member.
6.  Can access the room dashboard and add expenses.

Invitation acceptance must be validated on the server. Expired, revoked,
already-used (if single-use), or full-room invitations must be rejected.

### 4.3 Add an expense

1.  Member selects **Add Expense**.
2.  Enters title, amount, category, payer and date.
3.  Selects Equal Split or Custom Split.
4.  Selects the members included in the split.
5.  Reviews the per-member amounts.
6.  Submits the expense.
7.  Server validates and stores the expense and its splits atomically.
8.  All room members see the updated expense and balances.

### 4.4 Settle a balance

1.  Member opens Balances / Settlement.
2.  Application shows suggested transfers.
3.  Payer transfers money outside the application.
4.  Payer records the payment against a suggested transfer.
5.  Receiver confirms or rejects it.
6.  Only a confirmed payment reduces the outstanding balance.
7.  The payment remains in settlement history.

------------------------------------------------------------------------

## 5. Functional Requirements

## 5.1 Authentication and Profile

Features: - Sign up. - Sign in. - Sign out. - Forgot password and
password reset. - Session persistence. - Profile name and optional
avatar. - Protected application routes. - Optional email verification
depending on Supabase Auth configuration.

Acceptance criteria: - Unauthenticated users cannot access room pages. -
Authenticated users can only access rooms where they are active
members. - User profile is created or updated safely after
registration. - Password reset uses Supabase Auth's supported redirect
flow.

## 5.2 Room Management

Room fields: - `name` --- required. - `description` --- optional. -
`owner_id` --- authenticated user. - `max_members` --- default 4. -
`status` --- active or archived. - `created_at`, `updated_at`.

Features: - Create a room. - List rooms the user belongs to. - View room
details. - Invite members. - View member list and roles. - Owner can
remove a member, subject to financial-history safeguards. - Member can
leave a room only when policy permits.

Rules: - Room creator becomes the owner and an active member. - A user
cannot join the same room more than once. - Room membership must be
unique by `(room_id, user_id)`. - Joining is blocked when active
membership count reaches `max_members`. - Do not hard-delete a member
who has expenses or settlement history. Deactivate membership and
preserve historical records. - A room with financial history should be
archived, not hard-deleted.

## 5.3 Invitations

Invitation fields: - Room ID. - Secure random token or token hash. -
Created by. - Expiry timestamp. - Optional maximum uses. - Use count. -
Status: active, revoked, expired, exhausted. - Created timestamp.

Requirements: - Owner can generate an invitation link. - Owner can
revoke an invitation. - Default expiry: configurable; recommend 7
days. - Invitation token must be unguessable. - Do not expose internal
database IDs as invitation secrets. - Validate token, expiry, status and
room capacity during acceptance. - Join operation must be transactional
to prevent two simultaneous joins exceeding room capacity.

## 5.4 Expense Categories

Provide default categories: - Groceries - Rent - Electricity - Water -
Internet - Cleaning - Food & Beverages - Maintenance - Transport - Other

MVP can use system-defined categories. Room-specific custom categories
can be deferred.

## 5.5 Expense Management

Expense fields: - Room. - Expense cycle. - Title. - Amount. -
Category. - Paid by user. - Expense date. - Split type: `equal` or
`custom`. - Optional description. - Created by. - Timestamps. - Optional
soft-delete timestamp.

Features: - Add expense. - View expense list and details. - Edit own
expense. - Delete own expense. - Filter by cycle, date range, category
and payer. - Search by title. - Show payer and included split members.

Validation: - Amount must be greater than zero. - Amount must have no
more than two decimal places. - Title is required. - Payer must be an
active member of the same room. - Every split participant must be an
active member of the same room. - At least one split participant is
required. - Expense date must fall inside the selected active cycle. -
Total split amount must exactly equal the expense amount. - The payer
does not have to be included in the split. - Do not accept
client-calculated balances as trusted input.

### 5.5.1 Equal split

The expense amount is divided equally among selected members.

Example: ₹1,000 shared by 3 members: - Member A: ₹333.34 - Member B:
₹333.33 - Member C: ₹333.33

The one-paisa remainder must be distributed deterministically so that
split totals equal exactly ₹1,000. Use integer paise for calculation or
PostgreSQL `numeric`, not JavaScript floating-point arithmetic.

### 5.5.2 Custom split

The user enters a share amount for each selected member.

Validation: - Each share must be zero or positive; zero-share members
should normally be omitted. - Sum of shares must exactly equal the
expense amount. - Show remaining amount while entering shares. - Disable
submission until the split is valid.

### 5.5.3 Expense editing and deletion

-   Only the creator/payer may edit or delete an expense in the MVP,
    unless owner override is explicitly added later.
-   Expense edits must update the expense and all splits in one database
    transaction.
-   If a cycle has confirmed settlements, do not silently change
    financial history. Either block edits/deletion for the closed cycle
    or require an explicit adjustment/reopen workflow.
-   Prefer soft deletion or an auditable reversal record once an expense
    has affected a confirmed settlement.
-   Every change must trigger balance refresh/recalculation.

## 5.6 Expense Cycles

A room has one active cycle at a time.

Cycle fields: - Room ID. - Name/label. - Start date. - End date. -
Status: `active`, `closed`. - Created by. - Closed timestamp.

Requirements: - Owner creates a custom date range. - Start date must be
before or equal to end date. - No overlapping active cycles in the same
room. - Only one active cycle per room. - Expense date must be within
the active cycle's inclusive date range. - Previous cycles remain
viewable. - Closed cycles are read-only in the MVP. - Owner can create
the next cycle after closing the current one. - A cycle cannot be closed
while settlement/payment requests are in an inconsistent in-flight
state, unless the owner explicitly resolves them.

### 5.6.1 Carry-forward

When a cycle closes with unpaid balances: - Preserve the closed cycle's
final balances and settlement records. - Show prior-cycle outstanding
amounts separately in the next cycle. - Do not rewrite old expense
shares or old confirmed settlements. - The next cycle dashboard should
show: current-cycle balance, previous outstanding, and combined net
position. - Carry-forward must be represented as an opening
balance/ledger entry, not by copying old expenses into the new cycle.

For the MVP, implement carry-forward as a separate opening-balance
record or ledger entry. If this is deferred, clearly show unpaid
previous-cycle settlements and do not imply that the new cycle is fully
settled.

## 5.7 Dashboard

The dashboard is room-specific and updates when room data changes.

Summary cards: 1. Total expenses in selected cycle. 2. Amount paid by
current user. 3. Current user's expense share. 4. Current user's net
balance.

Other sections: - Current cycle dates and status. - Recent expenses. -
Member-wise paid/share/balance table. - Category-wise expense summary. -
Expense trend by date. - Amount others owe the current user. - Amount
the current user owes others. - Pending payment confirmations. - Quick
Add Expense action.

Definitions: - **Total paid:** Sum of expense amounts where the user is
the payer. - **Expense share:** Sum of the user's expense split
amounts. - **Net balance:** Total paid minus expense share, adjusted for
confirmed settlement ledger entries and opening balances. - Positive net
balance: the user is a net creditor. - Negative net balance: the user is
a net debtor.

Do not mix cycle expense totals with lifetime totals. Clearly label the
selected date range.

## 5.8 Balance Calculation

For a cycle before settlements:

`member_net = total_paid - total_share`

Across all members:

`sum(member_net) = 0`

After confirmed settlements, use a consistent ledger model.

Recommended ledger convention: - Expense payment creates a credit for
the payer. - Expense split creates a debit for each participant. -
Confirmed settlement transfers reduce the payer's payable balance and
the receiver's receivable balance. - Submitted-but-unconfirmed payments
do not change confirmed balances. - Rejected payments do not change
balances.

The application must calculate balances from authoritative database
records, not from values stored in browser state.

For each member show: - Total paid. - Total share. - Net balance before
settlement. - Confirmed settlements paid. - Confirmed settlements
received. - Remaining balance.

The total net balance across members must equal zero, including opening
balances.

## 5.9 Settlement Suggestions

Generate suggested transfers from debtor members to creditor members.

Example:

  Member     Net balance
  -------- -------------
  Rahul          +₹1,875
  Aman           -₹1,125
  Mohit            -₹125
  Karan            -₹625

Suggested transfers: - Aman pays Rahul ₹1,125. - Mohit pays Rahul
₹125. - Karan pays Rahul ₹625.

Use a deterministic greedy matching algorithm: 1. Separate creditors and
debtors. 2. Sort by remaining absolute balance. 3. Match a debtor to a
creditor for the smaller outstanding amount. 4. Reduce both balances. 5.
Continue until all balances are zero within one paisa.

Suggestions are not payments and must not change balances by themselves.

## 5.10 Manual Settlement Workflow

Settlement record fields: - Room ID. - Cycle ID. - From user. - To
user. - Suggested amount. - Status. - Created timestamp.

Payment record fields: - Settlement ID. - Submitted by. - Amount paid. -
Payment date. - Optional note/reference. - Status: `submitted`,
`confirmed`, `rejected`. - Confirmed/rejected by. - Confirmation
timestamp.

Workflow: 1. Payer selects a suggested transfer. 2. Payer records full
or partial amount paid. 3. Status becomes `submitted`. 4. Receiver
confirms or rejects. 5. Confirmed payment is written to the financial
ledger. 6. Remaining balance and suggestions are recalculated.

Rules: - Only the intended payer can submit a payment. - Only the
intended receiver can confirm/reject it. - Amount must be positive and
cannot exceed the outstanding amount for that transfer. - Partial
payments are supported. - Duplicate submissions must be prevented. -
Confirmation must be transactional and idempotent. - Submitted payments
must not reduce confirmed balances. - Rejected payments remain
outstanding. - Keep immutable payment history.

## 5.11 Expense History and Reports

MVP: - Current cycle list. - Previous cycle list. - Filter by date,
category, payer and member. - Search title. - Expense detail view. -
Cycle summary. - Settlement history. - Member summary.

Defer PDF/Excel exports unless time permits.

## 5.12 Real-time Updates

Use Supabase Realtime for relevant room updates.

Events/tables to watch: - Expenses and expense splits. - Room
memberships. - Expense cycles. - Settlement/payment records.

Requirements: - Subscribe only to the selected room. - Authorize access
using RLS. - Update dashboard and expense list without full page
refresh. - Clean up subscriptions when components unmount or room
changes. - Do not rely on Realtime as the source of truth; refetch
authoritative data after receiving an event. - Handle reconnects and
missed events by refreshing data.

------------------------------------------------------------------------

## 6. Database Schema

Use PostgreSQL with UUID primary keys. Use `numeric(12,2)` for money, or
integer paise consistently. Do not use floating-point columns for
currency.

### 6.1 `profiles`

  Column       Type            Notes
  ------------ --------------- ----------------------------
  id           uuid PK         References `auth.users.id`
  full_name    text            Required
  avatar_url   text nullable   Optional
  created_at   timestamptz     
  updated_at   timestamptz     

Create a profile row safely when a user signs up, using a database
trigger or trusted server-side flow.

### 6.2 `rooms`

  Column        Type               Notes
  ------------- ------------------ ------------------
  id            uuid PK            
  name          text               Required
  description   text nullable      
  owner_id      uuid FK profiles   
  max_members   int                Default 4
  status        text/enum          active, archived
  created_at    timestamptz        
  updated_at    timestamptz        

### 6.3 `room_members`

  Column      Type                   Notes
  ----------- ---------------------- ------------------
  id          uuid PK                
  room_id     uuid FK rooms          
  user_id     uuid FK profiles       
  role        text/enum              owner, member
  status      text/enum              active, inactive
  joined_at   timestamptz            
  left_at     timestamptz nullable   

Constraint: unique `(room_id, user_id)` or an equivalent strategy that
prevents duplicate active membership.

### 6.4 `room_invitations`

  Column       Type               Notes
  ------------ ------------------ ----------------------------
  id           uuid PK            
  room_id      uuid FK rooms      
  token_hash   text unique        Store hash where practical
  created_by   uuid FK profiles   
  expires_at   timestamptz        
  max_uses     int nullable       
  use_count    int                Default 0
  status       text/enum          active, revoked, exhausted
  created_at   timestamptz        

### 6.5 `expense_categories`

  Column       Type            Notes
  ------------ --------------- -------
  id           uuid PK         
  name         text            
  icon         text nullable   
  is_system    boolean         
  created_at   timestamptz     

### 6.6 `expense_cycles`

  Column       Type                   Notes
  ------------ ---------------------- ----------------
  id           uuid PK                
  room_id      uuid FK rooms          
  name         text                   
  start_date   date                   
  end_date     date                   
  status       text/enum              active, closed
  created_by   uuid FK profiles       
  closed_at    timestamptz nullable   
  created_at   timestamptz            

Enforce one active cycle per room using a partial unique index. Validate
date overlaps in a database transaction or database function.

### 6.7 `expenses`

  Column         Type                     Notes
  -------------- ------------------------ ---------------
  id             uuid PK                  
  room_id        uuid FK rooms            
  cycle_id       uuid FK expense_cycles   
  title          text                     
  amount         numeric(12,2)            Positive
  category_id    uuid FK categories       
  paid_by        uuid FK profiles         
  expense_date   date                     
  split_type     text/enum                equal, custom
  description    text nullable            
  created_by     uuid FK profiles         
  created_at     timestamptz              
  updated_at     timestamptz              
  deleted_at     timestamptz nullable     

### 6.8 `expense_splits`

  Column         Type               Notes
  -------------- ------------------ --------------
  id             uuid PK            
  expense_id     uuid FK expenses   
  user_id        uuid FK profiles   
  share_amount   numeric(12,2)      Non-negative
  created_at     timestamptz        

Constraint: unique `(expense_id, user_id)`. Enforce sum of splits equals
expense amount in a trusted database function/transaction, not only in
the client.

### 6.9 `settlements`

  Column             Type                     Notes
  ------------------ ------------------------ ----------------------------
  id                 uuid PK                  
  room_id            uuid FK rooms            
  cycle_id           uuid FK expense_cycles   
  from_user_id       uuid FK profiles         Debtor
  to_user_id         uuid FK profiles         Creditor
  suggested_amount   numeric(12,2)            
  status             text/enum                open, completed, cancelled
  created_at         timestamptz              

A suggestion may be regenerated. Avoid treating a suggestion as a
confirmed payment.

### 6.10 `settlement_payments`

  Column          Type                        Notes
  --------------- --------------------------- --------------------------------
  id              uuid PK                     
  settlement_id   uuid FK settlements         
  submitted_by    uuid FK profiles            
  amount          numeric(12,2)               
  payment_date    date                        
  note            text nullable               
  status          text/enum                   submitted, confirmed, rejected
  confirmed_by    uuid FK profiles nullable   
  confirmed_at    timestamptz nullable        
  created_at      timestamptz                 

### 6.11 Optional `opening_balances`

Use this table if unpaid balances are carried into a new cycle.

  Column            Type                     Notes
  ----------------- ------------------------ ----------------
  id                uuid PK                  
  room_id           uuid FK rooms            
  cycle_id          uuid FK expense_cycles   New cycle
  user_id           uuid FK profiles         
  amount            numeric(12,2)            Signed balance
  source_cycle_id   uuid FK expense_cycles   Previous cycle
  created_at        timestamptz              

Opening balances must sum to zero for a room/cycle.

------------------------------------------------------------------------

## 7. Database Security and RLS

Enable RLS on every table containing private user/room data.

Core rules: - A user can read room data only if they are an active
member of that room. - Only room members can read expenses, splits,
balances and settlements. - Only active members can create expenses. -
Expense creator/payer restrictions apply to updates and deletes. - Only
room owner can manage invitations, membership and cycles. - Only the
intended payer can submit a settlement payment. - Only the intended
receiver can confirm/reject it. - A user cannot assign an arbitrary
payer or split participant outside the room. - Prevent users from
changing their own role to owner. - Never ship the Supabase service-role
key to the client.

Prefer security-definer database functions for sensitive multi-row
operations such as: - Accepting an invitation. - Creating/updating an
expense with splits. - Confirming a payment. - Closing a cycle and
creating opening balances.

Such functions must validate `auth.uid()` and membership/role
internally. Avoid unsafe security-definer functions with an uncontrolled
`search_path`.

Test RLS using at least two different users and two rooms.

------------------------------------------------------------------------

## 8. Application Routes and Screens

Suggested Next.js App Router structure:

### Public routes

-   `/` --- Landing / redirect.
-   `/login` --- Login.
-   `/register` --- Registration.
-   `/forgot-password` --- Password reset request.
-   `/reset-password` --- Password update.
-   `/invite/[token]` --- Invitation acceptance.

### Authenticated routes

-   `/dashboard` --- Room selection or default room dashboard.
-   `/rooms/new` --- Create room.
-   `/rooms/[roomId]` --- Room dashboard.
-   `/rooms/[roomId]/expenses` --- Expense list.
-   `/rooms/[roomId]/expenses/new` --- Add expense.
-   `/rooms/[roomId]/expenses/[expenseId]` --- Expense details/edit.
-   `/rooms/[roomId]/members` --- Members.
-   `/rooms/[roomId]/balances` --- Member balances.
-   `/rooms/[roomId]/settlements` --- Settlement suggestions and
    history.
-   `/rooms/[roomId]/cycles` --- Cycle history and management.
-   `/rooms/[roomId]/reports` --- Reports.
-   `/settings/profile` --- Profile settings.

### Main navigation

-   Dashboard
-   Expenses
-   Balances
-   Settlements
-   Members
-   Cycles
-   Settings

Mobile layout should use a compact navigation pattern and a prominent
Add Expense action.

------------------------------------------------------------------------

## 9. Suggested Project Structure

``` text
flatmate/
├── public/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   ├── invite/
│   │   ├── api/
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   └── shared/
│   ├── features/
│   │   ├── auth/
│   │   ├── rooms/
│   │   ├── invitations/
│   │   ├── expenses/
│   │   ├── cycles/
│   │   ├── balances/
│   │   ├── settlements/
│   │   └── dashboard/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── validations/
│   │   ├── calculations/
│   │   └── utils/
│   ├── hooks/
│   ├── types/
│   └── middleware.ts
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── config.toml
├── tests/
├── .env.example
├── next.config.ts
├── package.json
└── README.md
```

Use the current supported Next.js conventions. Supabase SSR
authentication should use the official `@supabase/ssr` package and the
current recommended cookie/session approach. Do not copy outdated
middleware examples without checking the installed Next.js version.

------------------------------------------------------------------------

## 10. API / Server Action Design

Use server actions or route handlers for mutations. Keep database
operations and financial calculations in reusable server-side modules.

Suggested operations:

  Operation                    Purpose
  ---------------------------- --------------------------------------
  `createRoom`                 Create room and owner membership
  `createInvitation`           Generate invitation
  `acceptInvitation`           Validate and join room
  `createExpense`              Create expense and splits atomically
  `updateExpense`              Update expense and splits atomically
  `deleteExpense`              Soft-delete or reverse expense
  `createExpenseCycle`         Create next custom cycle
  `closeExpenseCycle`          Close cycle and preserve balances
  `getRoomDashboard`           Return cycle dashboard aggregates
  `getMemberBalances`          Return paid/share/net balances
  `getSettlementSuggestions`   Generate debtor-creditor transfers
  `submitSettlementPayment`    Record payment request
  `confirmSettlementPayment`   Confirm and post payment
  `rejectSettlementPayment`    Reject payment request

All operations must: - Verify authenticated user. - Verify room
membership and role. - Validate input with Zod or equivalent server-side
validation. - Use database transactions/RPC for multi-table financial
mutations. - Return safe, structured errors. - Revalidate/refetch
affected UI data.

------------------------------------------------------------------------

## 11. Implementation Plan

Build in the following order. Do not start with charts or visual polish
before the financial model is correct.

### Phase 1 --- Project foundation

Tasks: - Create Next.js App Router project with TypeScript. - Configure
Tailwind CSS and shadcn/ui. - Create Supabase project. - Configure local
environment variables. - Install and configure Supabase JS and
`@supabase/ssr`. - Implement auth callback/session handling. - Create
protected route/layout structure. - Add linting and formatting. - Add
`.env.example`.

Deliverable: users can register, log in, log out and access a protected
dashboard shell.

### Phase 2 --- Database and security foundation

Tasks: - Create schema migrations. - Add foreign keys, unique
constraints and indexes. - Add profile creation flow. - Add RLS policies
for every private table. - Add seed categories. - Create test users and
rooms for local testing. - Test room isolation with multiple users.

Deliverable: secure database foundation with tested access control.

### Phase 3 --- Room and invitation management

Tasks: - Create room form. - Create owner membership. - Room list and
room switcher. - Generate secure invitation tokens. - Invitation
acceptance page. - Enforce expiry and member limit. - Add member list
and owner controls.

Deliverable: owner can create a room and invite flatmates.

### Phase 4 --- Expense cycles

Tasks: - Create custom cycle form. - Validate date range and overlaps. -
Enforce one active cycle per room. - Display current and previous
cycles. - Block expenses outside active cycle. - Add close-cycle flow
and safeguards.

Deliverable: room has a valid custom expense period and cycle history.

### Phase 5 --- Expense management

Tasks: - Expense list and filters. - Add/edit/delete expense screens. -
Category selection. - Payer selection. - Equal split calculator. -
Custom split editor. - Server-side amount validation. - Atomic expense +
split write. - Expense details view.

Deliverable: members can reliably record shared expenses.

### Phase 6 --- Financial engine

Tasks: - Implement paid/share aggregation. - Implement net balance
calculation. - Handle paise rounding. - Add settlement adjustment
logic. - Implement deterministic settlement suggestion algorithm. - Add
unit tests for edge cases. - Ensure total member balances equal zero.

Deliverable: accurate member balances and payment suggestions.

### Phase 7 --- Manual settlements

Tasks: - Settlement suggestion UI. - Full and partial payment
submission. - Receiver confirmation/rejection. - Idempotent confirmation
operation. - Settlement history. - Recalculate outstanding balances. -
Prevent duplicate or overpayment.

Deliverable: members can settle balances with an auditable confirmation
flow.

### Phase 8 --- Dashboard and real-time updates

Tasks: - Summary cards. - Member-wise summary. - Recent expenses. -
Category and date charts. - Owed-to-me / I-owe sections. - Supabase
Realtime subscriptions. - Refresh authoritative data after events. -
Handle reconnects and stale data.

Deliverable: dashboard updates for all room members.

### Phase 9 --- QA and deployment

Tasks: - Run unit and integration tests. - Test RLS with separate
accounts. - Test mobile and desktop layouts. - Test invitation expiry
and room capacity. - Test expense edits/deletions. - Test partial and
rejected settlements. - Configure production Supabase Auth URLs. -
Configure Vercel environment variables. - Deploy and smoke-test
production. - Document backup/export approach.

Deliverable: production-ready MVP.

------------------------------------------------------------------------

## 12. Acceptance Criteria

The MVP is complete when all of the following work:

### Authentication and rooms

-   User can register and log in.
-   Owner can create a room.
-   Owner can invite another user.
-   Invitee can join using a valid link.
-   Invalid/expired/revoked invitations are rejected.
-   Room capacity is enforced.
-   Non-members cannot access room data.

### Expenses

-   Member can add an expense.
-   Equal split works for 2, 3 and 4 members.
-   Custom split works.
-   Invalid split totals are rejected.
-   Payer can be excluded from the split.
-   Expense date is checked against active cycle.
-   Edit/delete correctly updates all calculations.

### Balances and settlements

-   Paid and share totals are correct.
-   Net balances sum to zero.
-   Suggestions match debtor and creditor balances.
-   Submitted payment does not reduce confirmed balance.
-   Receiver can confirm or reject payment.
-   Partial payments work.
-   Confirmed payments update balances exactly once.
-   Settlement history remains available.

### Cycles and dashboard

-   Owner can configure a custom date range.
-   Only one active cycle exists per room.
-   Previous cycles remain visible.
-   Closed cycle is protected from accidental edits.
-   Dashboard totals match underlying expenses and splits.
-   Realtime updates reach other room members.

------------------------------------------------------------------------

## 13. Critical Test Scenarios

1.  ₹100 split equally among 3 members produces ₹33.34, ₹33.33 and
    ₹33.33.
2.  ₹1,000 custom split across 4 members totals exactly ₹1,000.
3.  Payer is not included in the split.
4.  One member pays all expenses and others owe their shares.
5.  A member joins after the cycle has started; historical expenses do
    not automatically include them.
6.  A member is removed; historical expense and settlement records
    remain intact.
7.  An expense is edited after a payment request exists.
8.  A submitted payment is rejected.
9.  A partial payment is confirmed.
10. Two confirmation requests are sent simultaneously; only one is
    applied.
11. A member tries to access a different room by changing the URL.
12. Two users attempt to join the final available room slot
    simultaneously.
13. A cycle closes with outstanding balances.
14. The next cycle displays previous outstanding separately.
15. A deleted/reversed expense does not corrupt confirmed settlement
    history.

------------------------------------------------------------------------

## 14. UX and Design Guidelines

-   Mobile-first responsive design.
-   Clean, modern household-finance dashboard.
-   Avoid overly complex accounting terminology.
-   Use ₹ and Indian number formatting.
-   Make Add Expense accessible within one or two taps.
-   Use clear positive/negative balance labels.
-   Always distinguish "paid", "your share", "you owe" and "you will
    receive".
-   Confirm destructive actions.
-   Show loading, empty, success and error states.
-   Provide clear confirmation before closing a cycle.
-   Use accessible contrast, labels and keyboard navigation.

Suggested visual direction: - Neutral background. - White or
subtle-surface cards. - One restrained green accent for
positive/confirmed states. - Red/orange for payable or warning states. -
Clear typography and compact tables. - Responsive cards on mobile
instead of wide tables.

------------------------------------------------------------------------

## 15. Environment Variables

Example `.env.local`:

``` env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Use the current Supabase publishable key format if provided by the
project. Never put a secret/service-role key in a `NEXT_PUBLIC_`
variable.

If a server-only administrative operation is genuinely required, use a
server-only environment variable, restrict its use to trusted server
code, and prefer RLS-protected user-scoped operations or database
functions wherever possible.

Vercel must have the same required environment variables configured for
the production environment.

------------------------------------------------------------------------

## 16. Definition of Done

A feature is complete only when: - UI is responsive. - Server-side
validation is implemented. - RLS and authorization are verified. -
Loading, empty and error states exist. - Financial changes are
transactional. - Automated tests cover core logic. - No secret key is
exposed to the browser. - Realtime updates do not bypass
authorization. - Documentation is updated.

------------------------------------------------------------------------

## 17. Instructions for the AI Development Agent

Build this application according to this PRD.

Mandatory instructions: 1. Use Next.js App Router with TypeScript. 2.
Use Supabase Auth, PostgreSQL, RLS and Realtime. 3. Use the official
Supabase SSR integration for Next.js. 4. Do not create a separate
Laravel or Node backend. 5. Keep database migrations in the repository.
6. Never expose service-role credentials. 7. Enforce authorization in
RLS and trusted server/database operations. 8. Keep all financial
calculations in tested server-side modules or trusted database
functions. 9. Use exact decimal/paise arithmetic. 10. Make expense and
settlement writes atomic. 11. Preserve historical records after cycle
closure. 12. Do not silently modify confirmed financial history. 13. Do
not implement out-of-scope features without approval. 14. Build and test
one phase at a time. 15. Before implementing a phase, inspect the
existing codebase and avoid overwriting working functionality. 16. At
the end of each phase, report changed files, migrations, tests run and
any remaining issues.

**Recommended first implementation milestone:** Authentication, room
creation, invitation acceptance, database schema and RLS. Do not build
the full dashboard until room access and data isolation are secure.
