# FlatMate --- Design System & UI/UX Guidelines

**Document:** `DESIGN.md`\
**Product:** FlatMate --- Shared Flat Expense Manager\
**Version:** 1.0\
**Design direction:** Minimal, modern, shadcn/ui-inspired finance
dashboard\
**Target:** Responsive web, desktop-first dashboard with mobile-first
interaction patterns

------------------------------------------------------------------------

## 1. Design Vision

FlatMate should look like a polished, calm, trustworthy finance
application. The interface should make shared expenses and personal
balances understandable at a glance.

The design should be: - Minimal and uncluttered. - Modern, professional
and friendly. - Familiar to users of well-designed SaaS dashboards. -
Consistent with shadcn/ui component patterns. - Highly usable on mobile,
where members will add most expenses. - Focused on numbers, clarity and
fast everyday actions.

### 1.1 Design principles

1.  **Clarity over decoration:** prioritize amount, payer, split and
    balance information.
2.  **One obvious primary action:** Add Expense should always be easy to
    find.
3.  **Consistent financial language:** always distinguish Paid, Your
    Share, You Owe and You Get Back.
4.  **Quiet surfaces:** use borders and subtle backgrounds instead of
    heavy shadows and gradients.
5.  **Responsive by design:** adapt tables into cards on small screens.
6.  **Accessible status:** never communicate positive/negative status
    through color alone; include labels and signs.
7.  **Trustworthy interactions:** confirm destructive and financial
    actions, and clearly show pending vs confirmed states.

------------------------------------------------------------------------

## 2. Visual Direction

### 2.1 Overall aesthetic

Use a light-first interface inspired by shadcn/ui: - White page
surfaces. - Very light neutral application background. - Thin neutral
borders. - Dark charcoal typography. - Emerald green as the primary
accent. - Muted secondary text. - Small, consistent corner radii. -
Minimal shadows. - No glassmorphism. - No large gradient backgrounds. -
No decorative illustrations on core dashboard screens.

### 2.2 Brand personality

FlatMate should feel: - Simple. - Trustworthy. - Practical. -
Friendly. - Financially clear.

Avoid a corporate banking feel and avoid a playful cartoon style. Use
restrained visual details.

### 2.3 Reference keywords

Use these keywords when implementing: `shadcn/ui`, `minimal SaaS`,
`clean finance dashboard`, `neutral surfaces`, `emerald accent`,
`subtle borders`, `compact data table`, `clear typography`,
`mobile-first`.

------------------------------------------------------------------------

## 3. Color System

Use semantic design tokens rather than hard-coded colors throughout
components. Prefer shadcn/ui CSS variables and Tailwind semantic
classes.

### 3.1 Light theme

  Token                Suggested value   Usage
  -------------------- ----------------- ----------------------------------
  Background           `#FAFAFA`         App background
  Foreground           `#171717`         Main text
  Card                 `#FFFFFF`         Cards and dialogs
  Card foreground      `#171717`         Card text
  Primary              `#16A34A`         Main actions and selected states
  Primary foreground   `#FFFFFF`         Text on primary
  Secondary            `#F4F4F5`         Secondary surfaces
  Muted                `#F4F4F5`         Muted surfaces
  Muted foreground     `#71717A`         Secondary text
  Border               `#E4E4E7`         Borders and separators
  Input                `#E4E4E7`         Input border
  Destructive          `#DC2626`         Delete and destructive actions
  Success              `#15803D`         Confirmed / positive
  Warning              `#D97706`         Pending / warning
  Info                 `#2563EB`         Informational status

### 3.2 Dark theme

Support dark mode if it can be implemented cleanly using shadcn/ui
tokens. Light mode is the primary design target.

  Token                Suggested value   Usage
  -------------------- ----------------- ---------------------
  Background           `#09090B`         App background
  Foreground           `#FAFAFA`         Main text
  Card                 `#18181B`         Cards and dialogs
  Card foreground      `#FAFAFA`         Card text
  Primary              `#22C55E`         Main actions
  Primary foreground   `#052E16`         Text on primary
  Secondary            `#27272A`         Secondary surfaces
  Muted                `#27272A`         Muted surfaces
  Muted foreground     `#A1A1AA`         Secondary text
  Border               `#27272A`         Borders
  Destructive          `#EF4444`         Destructive actions

### 3.3 Financial semantic colors

  -----------------------------------------------------------------------
  Meaning                 Color                   Required text label
  ----------------------- ----------------------- -----------------------
  Receivable / positive   Green                   `You get back` /
  balance                                         `To receive`

  Payable / negative      Red or amber            `You owe` / `To pay`
  balance                                         

  Settled / confirmed     Green                   `Confirmed`

  Pending confirmation    Amber                   `Pending`

  Rejected                Red                     `Rejected`

  Neutral / no balance    Gray                    `Settled`
  -----------------------------------------------------------------------

Do not use green/red alone. Include labels, `+` / `−` signs, and
accessible text.

------------------------------------------------------------------------

## 4. Typography

Use **Geist Sans** or the default Geist font available in the Next.js
ecosystem. Use Geist Mono only for optional tabular numeric emphasis.

Typography guidance: - Page title: 24--28px, semibold. - Section
heading: 16--18px, semibold. - Card label: 12--14px, medium, muted. -
Main amount: 26--32px, semibold. - Table content: 13--14px. - Body text:
14px. - Helper text: 12--13px. - Button text: 14px, medium.

Use tabular numerals for currency and financial values so digits align
visually.

Use Indian currency formatting: - `₹1,250` - `₹12,500` - `₹1,25,000`

Never abbreviate important balances as `₹1.2K` where exact values are
needed.

------------------------------------------------------------------------

## 5. Layout and Spacing

### 5.1 Desktop application shell

Use a fixed-width left sidebar and a flexible content area.

Suggested dimensions: - Sidebar: 240px expanded; optional 68px
collapsed. - Header: 64px high. - Main content max width: 1440px. - Main
content padding: 28--32px desktop. - Main content padding: 20--24px
tablet. - Main content padding: 16px mobile. - Standard card radius:
10--12px. - Input/button height: 40px. - Compact control height: 36px.

Desktop shell: 1. Left sidebar with logo, room switcher and navigation.
2. Top header with current room/cycle context, notifications placeholder
if needed, and profile menu. 3. Main content with page title,
description, actions and page content.

Do not add a second navigation bar if the sidebar already provides
navigation.

### 5.2 Mobile shell

-   Use a compact top bar with FlatMate branding and room selector.
-   Use a bottom navigation bar for the most-used destinations: Home,
    Expenses, Balances and More.
-   Keep Add Expense as a prominent floating or clearly visible primary
    action.
-   Use full-width sheets or dialogs for expense forms on small screens.
-   Replace wide tables with stacked member/expense cards.
-   Keep important amounts visible without horizontal scrolling.

### 5.3 Spacing scale

Use Tailwind's consistent spacing scale: - 4px: icon/text micro gap. -
8px: compact related elements. - 12px: form field groups. - 16px:
standard component spacing. - 20--24px: card internal spacing. -
24--32px: section spacing. - 32--40px: major page section spacing.

Avoid arbitrary one-off spacing values unless needed for alignment.

------------------------------------------------------------------------

## 6. Component Standards

Use shadcn/ui components as the base. Customize tokens and variants
rather than building a separate component system.

Recommended components: - Button - Card - Input - Textarea - Label -
Select - Dropdown Menu - Dialog - Sheet - Alert Dialog - Popover -
Calendar / Date Picker - Tabs - Badge - Avatar - Separator - Table -
Skeleton - Tooltip - Sonner / Toast - Form components

### 6.1 Buttons

Primary: - Emerald background. - White text. - Used for Add Expense,
Create Room, Save and Confirm.

Secondary: - Neutral surface or outline. - Used for Cancel, Filters and
less prominent actions.

Destructive: - Red treatment. - Used for Delete Expense, Remove Member
and Revoke Invitation.

Guidelines: - Button height 40px by default. - Use clear action
labels. - Avoid icon-only buttons unless tooltip and accessible label
are provided. - Disable submit buttons during requests and prevent
duplicate submissions.

### 6.2 Cards

-   White surface in light mode.
-   1px subtle border.
-   10--12px radius.
-   No heavy shadow by default.
-   Consistent padding, usually 20--24px.
-   Avoid nesting cards inside cards without a clear reason.

### 6.3 Forms

-   Always show labels above inputs.
-   Use helper text for split rules and date constraints.
-   Display validation errors near the relevant field.
-   Preserve user input after recoverable errors.
-   Show a clear loading state during submission.
-   Use currency prefix `₹` without making the value ambiguous.
-   Use numeric input behavior appropriate for currency.
-   Avoid relying only on placeholder text.

### 6.4 Tables

Desktop: - Compact header row. - Subtle horizontal dividers. -
Right-align amounts. - Use consistent date formatting. - Keep row
actions in a dropdown menu. - Highlight the current user's row subtly.

Mobile: - Convert rows into cards or definition-list layouts. - Do not
force horizontal scrolling for the primary expense or balance
information.

### 6.5 Badges

Use small badges for: - Active - Closed - Pending - Submitted -
Confirmed - Rejected

Badges should be compact and restrained. Do not use badges for ordinary
labels or every piece of metadata.

------------------------------------------------------------------------

## 7. Navigation and Information Architecture

### 7.1 Desktop sidebar

Top: - FlatMate logo/wordmark. - Room switcher showing current room.

Primary navigation: 1. Overview 2. Expenses 3. Balances 4. Settlements
5. Members 6. Expense Cycles

Bottom: - Room Settings (owner only or visible with permission). -
Profile menu.

### 7.2 Mobile bottom navigation

Recommended: 1. Home 2. Expenses 3. Balances 4. More

Add Expense should be prominent and reachable with one tap.

### 7.3 Room switcher

If a user belongs to more than one room: - Show current room name. -
Dropdown lists rooms the user belongs to. - Include Create Room / Join
Room actions where appropriate. - Never show rooms the user is not a
member of.

------------------------------------------------------------------------

## 8. Screen-by-Screen Design Requirements

## 8.1 Authentication

Screens: - Login. - Register. - Forgot password. - Reset password.

Design: - Centered narrow form, max width around 400px. - FlatMate
wordmark. - Short heading and supporting copy. - Email and password
fields. - Clear primary action. - Link to alternate auth action. -
Minimal decorative treatment. - Clear validation and auth error states.

Do not add social login buttons unless those providers are configured in
Supabase.

## 8.2 Create / Join Room

Create Room: - Room name. - Optional description. - Maximum members
(default 4). - Initial cycle start date and end date. - Clear note that
the creator becomes room owner.

Join Room: - Room name and owner/inviter information. - Current member
count and maximum capacity. - Invitation validity. - Join Room primary
action. - Clear invalid, expired, revoked and full-room states.

## 8.3 Dashboard

The dashboard is the most important screen.

Header: - Page title: `Overview` - Current room name. - Active cycle
label and date range. - Add Expense primary button.

Summary cards (four on desktop, two columns on tablet, stacked or
compact grid on mobile): 1. **Total Expenses** --- total room expenses
in the selected cycle. 2. **You Paid** --- amount paid by the signed-in
user. 3. **Your Share** --- amount allocated to the signed-in user. 4.
**Your Balance** --- net amount after confirmed settlements and
applicable opening balance.

Balance card: - Positive: `You get back ₹X`. - Negative: `You owe ₹X`. -
Zero: `You're settled`. - Always show exact amount.

Main dashboard layout: - Left/main column: Recent Expenses. -
Right/secondary column: Your Balance / Settlement Summary and category
breakdown. - Member summary section below. - Optional small expense
trend chart if enough data exists.

Empty state: - Friendly message: `No expenses yet`. - Explain that the
first expense starts the room's activity. - Primary action:
`Add your first expense`.

Do not show meaningless empty charts or fake sample numbers in
production.

## 8.4 Expense List

Header: - `Expenses` - Cycle/date range selector. - Add Expense button.

Filters: - Search by title. - Category. - Paid by. - Date range. - Split
type (optional).

Desktop columns: - Expense. - Category. - Paid by. - Date. - Split. -
Amount. - Actions.

Each row: - Show title and optional short description. - Category icon
and label. - Payer avatar/name. - Date. - Equal / Custom badge. - Exact
amount. - Dropdown for permitted edit/delete actions.

Mobile: - Each expense is a compact card. - Show title, category, payer
and date. - Amount is visually prominent. - Show split type as secondary
metadata.

Empty state: - `No expenses found`. - If filters are active, offer Clear
filters. - Otherwise show Add Expense action.

## 8.5 Add / Edit Expense

Use a Dialog on desktop and a Sheet or full-screen page on mobile.

Form order: 1. Expense title. 2. Amount. 3. Category. 4. Expense date.
5. Paid by. 6. Split type: Equal / Custom. 7. Split members. 8. Custom
share amounts when applicable. 9. Optional description. 10. Summary and
submit.

Equal split: - Show selected member avatars/names. - Show each
calculated share. - Clearly display any one-paisa rounding distribution.

Custom split: - Show one amount input per selected member. - Show total
allocated. - Show remaining amount. - Disable save until allocated total
equals expense amount exactly.

Footer: - Cancel. - Add Expense / Save Changes.

On success: - Close the form. - Show concise success toast. - Refresh
the expense list, dashboard and balances. - Realtime subscribers should
receive the update.

## 8.6 Expense Details

Show: - Expense title and amount. - Category. - Paid by. - Expense
date. - Cycle. - Split type. - Split member list with individual
shares. - Description. - Created by and timestamp where useful.

Actions: - Edit. - Delete (with confirmation). - Actions only appear
when permitted.

If the expense is in a closed cycle or affects confirmed financial
history, clearly explain why editing/deletion is unavailable.

## 8.7 Balances

Page title: `Balances`

Top summary: - Total room expense for selected cycle. - Current user's
net balance.

Member balance table: - Member. - Paid. - Share. - Net balance. -
Settlement status.

Use exact amounts and explicit labels: - `Gets back` - `Owes` -
`Settled`

Below the table: - `You owe` section. - `Owed to you` section. -
Suggested transfers.

Do not imply a transfer has happened merely because it is suggested.

## 8.8 Settlements

Separate the page into: - Suggested payments. - Awaiting your
confirmation. - Payments you submitted. - Confirmed history. - Rejected
history.

Suggested payment card: - Payer avatar/name. - Receiver avatar/name. -
Amount. - Button: `Record payment`.

Payment submission dialog: - Amount paid. - Payment date. - Optional
note/reference. - Submit for confirmation.

Receiver view: - Submitted by. - Amount. - Date. - Note. - Confirm
payment. - Reject payment.

Use clear status badges and confirmation dialogs. Confirmed payments
must be visually distinct from submitted payments.

## 8.9 Members

Show: - Member avatar. - Full name. - Role. - Join date. - Current cycle
balance.

Owner actions: - Invite member. - Remove/deactivate member, with
confirmation and historical-data warning.

Invitation panel: - Copy invitation link. - Expiration date. - Revoke
invitation.

Do not expose invitation tokens in general member lists.

## 8.10 Expense Cycles

Show: - Active cycle card with start/end dates. - Cycle status. -
Current cycle total. - Settlement progress. - Previous cycles list.

Owner actions: - Create next cycle. - Close current cycle.

Close cycle confirmation must explain: - The cycle becomes read-only. -
Previous expenses and settlements remain in history. - Outstanding
balances will be carried forward or displayed separately according to
the configured ledger behavior.

Never make cycle closure look like a simple dismissible action.

## 8.11 Reports

MVP reports: - Total expenses by category. - Expense trend by date. -
Member-wise paid vs share. - Cycle summary.

Use simple charts with accessible legends and tooltips. Hide charts when
there is insufficient data.

## 8.12 Settings and Profile

Profile: - Name. - Email (read-only if managed by auth). - Avatar if
supported. - Password reset action. - Theme preference.

Room settings: - Room name. - Description. - Maximum members. - Owner
details. - Invitation management. - Archive room action with
confirmation.

------------------------------------------------------------------------

## 9. Responsive Behavior

Breakpoints should follow Tailwind defaults unless the project has an
existing convention: - Small: below `640px`. - Medium: `640px` and
above. - Large: `1024px` and above. - Extra large: `1280px` and above.

### Mobile requirements

-   No horizontal overflow.
-   No wide data tables.
-   Buttons have comfortable touch targets (prefer at least 44px).
-   Forms use full-width inputs.
-   Dialogs become sheets/full-screen forms where appropriate.
-   Primary actions remain reachable.
-   Bottom navigation accounts for device safe areas.
-   Currency values remain readable and do not truncate.
-   Long room names and member names wrap safely.

### Tablet requirements

-   Sidebar may collapse.
-   Summary cards use two columns.
-   Tables can remain tables if readable.
-   Forms use a centered constrained width.

### Desktop requirements

-   Expanded sidebar.
-   Four summary cards in one row where space permits.
-   Multi-column dashboard layout.
-   Tables for expense and member summaries.

------------------------------------------------------------------------

## 10. Interaction and Motion

Keep motion subtle and functional.

Allowed: - 150--200ms hover/focus transitions. - Small dropdown and
dialog transitions. - Skeleton loading. - Button loading indicators. -
Subtle chart animation where it improves comprehension.

Avoid: - Large page transitions. - Parallax. - Bouncing elements. -
Decorative animated backgrounds. - Excessive hover movement.

Every interaction must have: - Default state. - Hover/focus state. -
Disabled state where applicable. - Loading state for async operations. -
Success/error feedback.

Use Sonner for concise toast feedback. Use AlertDialog for destructive
and financially significant actions.

------------------------------------------------------------------------

## 11. Accessibility

-   Use semantic HTML.
-   All form controls must have labels.
-   Icon-only controls require accessible names.
-   Dialogs and sheets must manage focus correctly.
-   Keyboard navigation must work.
-   Visible focus rings must be preserved.
-   Text and control contrast must meet WCAG AA where practical.
-   Do not convey status through color alone.
-   Charts should include a textual summary or accessible data
    alternative.
-   Respect reduced-motion preferences.

------------------------------------------------------------------------

## 12. Design Tokens and Implementation Notes

Use shadcn/ui CSS variables and semantic Tailwind classes: -
`bg-background` - `text-foreground` - `bg-card` -
`text-card-foreground` - `bg-muted` - `text-muted-foreground` -
`border-border` - `bg-primary` - `text-primary-foreground` -
`text-destructive`

Do not hard-code hex values inside individual components. Define the
color system centrally in the global stylesheet/theme configuration.

Recommended defaults: - Radius: approximately `0.625rem`. - Font: Geist
Sans. - Icons: Lucide. - Button size: default 40px height. - Input
height: 40px. - Card border: 1px. - Shadows: subtle or none. - Focus
ring: visible and consistent.

Use `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`
for formatting currency in the UI. The server remains authoritative for
calculations.

------------------------------------------------------------------------

## 13. Suggested Component Inventory

Create reusable components where they represent repeated product
patterns.

``` text
src/components/
├── ui/                         # shadcn/ui components
├── layout/
│   ├── app-sidebar.tsx
│   ├── mobile-nav.tsx
│   ├── app-header.tsx
│   └── room-switcher.tsx
├── dashboard/
│   ├── summary-card.tsx
│   ├── recent-expenses.tsx
│   ├── member-summary.tsx
│   └── category-breakdown.tsx
├── expenses/
│   ├── expense-form.tsx
│   ├── expense-list.tsx
│   ├── expense-row.tsx
│   ├── expense-card.tsx
│   ├── split-editor.tsx
│   └── expense-filters.tsx
├── balances/
│   ├── balance-summary.tsx
│   ├── member-balance-table.tsx
│   └── suggested-transfer.tsx
├── settlements/
│   ├── settlement-card.tsx
│   ├── payment-form.tsx
│   └── payment-status.tsx
└── shared/
    ├── currency.tsx
    ├── user-avatar.tsx
    ├── page-header.tsx
    ├── empty-state.tsx
    ├── loading-state.tsx
    └── confirm-dialog.tsx
```

Do not create a component for every tiny wrapper. Reuse components when
behavior and presentation are genuinely shared.

------------------------------------------------------------------------

## 14. UI Content and Microcopy

Prefer plain, human language.

  Context                     Preferred copy
  --------------------------- -----------------------
  Dashboard                   Overview
  Add expense                 Add expense
  Total paid by user          You paid
  User's allocated share      Your share
  Positive balance            You get back
  Negative balance            You owe
  Zero balance                You're settled
  Settlement suggestion       Suggested payment
  Payment awaiting receiver   Awaiting confirmation
  Confirmed payment           Payment confirmed
  No expenses                 No expenses yet
  No settlement due           Everyone is settled
  Closed cycle                Cycle closed

Avoid confusing financial labels such as `net debit`, `credit exposure`,
`ledger liability` in the everyday UI.

------------------------------------------------------------------------

## 15. Sample Dashboard Layout

Desktop wireframe:

``` text
┌──────────────────┬──────────────────────────────────────────────────────┐
│ FlatMate         │ Friends Flat                     [Profile Avatar]    │
│                  ├──────────────────────────────────────────────────────┤
│ Overview         │ Overview                          [ + Add expense ]  │
│ Expenses         │ December 5 – January 4  [Active]                      │
│ Balances         │                                                      │
│ Settlements      │ ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌──────┐│
│ Members          │ │Total       │ │You paid    │ │Your share  │ │Your  ││
│ Cycles           │ │expenses    │ │            │ │            │ │balance││
│                  │ └────────────┘ └────────────┘ └────────────┘ └──────┘│
│                  │                                                      │
│                  │ ┌─────────────────────────────┐ ┌──────────────────┐ │
│                  │ │ Recent expenses             │ │ Your settlement  │ │
│                  │ │                             │ │                  │ │
│                  │ │ Grocery       ₹1,500        │ │ You owe ₹500     │ │
│                  │ │ Electricity   ₹2,000        │ │ / get back       │ │
│                  │ │ Internet        ₹800        │ │                  │ │
│                  │ └─────────────────────────────┘ └──────────────────┘ │
│                  │                                                      │
│                  │ ┌──────────────────────────────────────────────────┐ │
│                  │ │ Member balances                                  │ │
│                  │ │ Member     Paid       Share       Balance        │ │
│                  │ │ Rahul      ...        ...         ...            │ │
│                  │ └──────────────────────────────────────────────────┘ │
└──────────────────┴──────────────────────────────────────────────────────┘
```

Mobile wireframe:

``` text
┌────────────────────────────┐
│ FlatMate          [Avatar] │
│ Friends Flat           [⌄] │
├────────────────────────────┤
│ Overview                   │
│ Dec 5 – Jan 4               │
│                            │
│ ┌────────────┐ ┌──────────┐│
│ │Total       │ │You paid  ││
│ │expenses    │ │          ││
│ └────────────┘ └──────────┘│
│ ┌────────────┐ ┌──────────┐│
│ │Your share  │ │Balance   ││
│ └────────────┘ └──────────┘│
│                            │
│ Recent expenses            │
│ Grocery             ₹1,500 │
│ Electricity         ₹2,000 │
│ Internet              ₹800 │
│                            │
│ Your balances              │
│ Rahul             Gets back│
│ Aman                    Owes│
│                            │
│ [ + Add expense ]          │
├────────────────────────────┤
│ Home  Expenses  Balances   │
│ More                       │
└────────────────────────────┘
```

Wireframes are structural guidance, not exact pixel specifications. Use
good judgment to produce a balanced, polished layout.

------------------------------------------------------------------------

## 16. Instructions for the AI Design / Development Agent

Implement the FlatMate interface using this document and the product
requirements document.

Mandatory: 1. Use shadcn/ui as the base component library. 2. Use
Tailwind CSS semantic tokens. 3. Use Geist Sans typography. 4. Use
Lucide icons. 5. Follow the light-first neutral + emerald visual system.
6. Make every screen responsive. 7. Prioritize the dashboard, expense
form, balances and settlements. 8. Use realistic UI states, but never
hard-code fake financial data into production. 9. Use reusable
components for repeated patterns. 10. Keep the UI minimal; avoid
unnecessary cards, gradients and decorative graphics. 11. Use accessible
labels, keyboard navigation and visible focus states. 12. Build loading,
empty, error, disabled and success states. 13. Use confirmation dialogs
for destructive and financial actions. 14. Clearly distinguish
suggested, submitted, confirmed and rejected payments. 15. Preserve
exact currency values and format them using Indian locale conventions.
16. Do not implement business logic only in the frontend. 17. Follow the
PRD for all financial definitions and permissions. 18. Do not add
features outside the MVP without approval.

### Recommended implementation sequence

1.  App shell, sidebar, header and mobile navigation.
2.  Authentication screens.
3.  Room creation and join screens.
4.  Dashboard layout and summary cards.
5.  Expense list and add/edit expense form.
6.  Balances screen.
7.  Settlement screens.
8.  Members and invitation screens.
9.  Expense cycle screens.
10. Reports and settings.
11. Responsive QA and accessibility pass.

**Final quality bar:** The result should feel like a carefully designed,
production-quality shadcn/ui application: restrained, consistent, fast
to understand and effortless to use on a phone.
