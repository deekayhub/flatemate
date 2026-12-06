import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "supabase", "migrations");
const migrationFiles = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort();

const OWNER = "11111111-1111-4111-8111-111111111111";
const MEMBER = "22222222-2222-4222-8222-222222222222";
const THIRD = "33333333-3333-4333-8333-333333333333";

function assert(condition, message) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
}

async function expectError(promise, message) {
  try {
    await promise;
  } catch {
    console.log(`PASS: ${message}`);
    return;
  }
  throw new Error(`FAIL: expected an error — ${message}`);
}

const db = new PGlite();

// Minimal Supabase auth shim so the migration can be exercised locally.
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;

  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text unique,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );

  create function auth.uid()
  returns uuid
  language sql
  stable
  as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
`);

for (const file of migrationFiles) {
  await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  console.log(`PASS: migration applied — ${file}`);
}

await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${OWNER}', 'owner@example.com', '{"full_name":"Room Owner"}'),
    ('${MEMBER}', 'member@example.com', '{"full_name":"Room Member"}'),
    ('${THIRD}', 'third@example.com', '{"full_name":"Third Member"}');
`);

const profiles = await db.query("select count(*)::int as count from public.profiles");
assert(profiles.rows[0].count === 3, "signup trigger creates a profile per user");

const categories = await db.query("select count(*)::int as count from public.expense_categories");
assert(categories.rows[0].count === 10, "system expense categories are seeded");

async function as(userId, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}

async function asAnon(fn) {
  await db.exec("set role anon;");
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}

function preview(token) {
  return (
    asAnon(() =>
      db.query("select * from public.get_invitation_preview($1)", [token]),
    )
  );
}

const created = await as(OWNER, () =>
  db.query(
    "select public.create_room($1, $2, $3, $4, $5, $6) as room_id",
    ["Flat 202", "Test flat", 3, "December", "2026-12-01", "2026-12-31"],
  ),
);
const roomId = created.rows[0].room_id;
assert(Boolean(roomId), "create_room returns a room id");

const ownerView = await as(OWNER, () =>
  db.query("select name from public.rooms where id = $1", [roomId]),
);
assert(ownerView.rows.length === 1, "owner can read their room");

const strangerView = await as(THIRD, () =>
  db.query("select id from public.rooms where id = $1", [roomId]),
);
assert(strangerView.rows.length === 0, "non-members cannot read room data");

const token = "flatmate-test-invitation-token-0001";
const hashResult = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [token],
);
const tokenHash = hashResult.rows[0].hash;

await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at, max_uses)
     values ($1, $2, $3, now() + interval '1 day', 1)`,
    [roomId, tokenHash, OWNER],
  ),
);
console.log("PASS: owner can create an invitation");

const previewBefore = await preview(token);
assert(
  previewBefore.rows.length === 1 &&
    previewBefore.rows[0].room_name === "Flat 202" &&
    previewBefore.rows[0].owner_name === "Room Owner" &&
    previewBefore.rows[0].member_count === 1 &&
    previewBefore.rows[0].max_members === 3 &&
    previewBefore.rows[0].accepting === true,
  "anonymous visitors can preview a valid invitation",
);

const previewInvalid = await preview("this-token-does-not-exist-000000");
assert(
  previewInvalid.rows.length === 0,
  "an invalid invitation token returns no preview",
);

const joined = await as(MEMBER, () =>
  db.query("select public.accept_invitation($1) as room_id", [token]),
);
assert(joined.rows[0].room_id === roomId, "member can accept a valid invitation");

const previewAfterJoin = await preview(token);
assert(
  previewAfterJoin.rows[0].member_count === 2 &&
    previewAfterJoin.rows[0].status === "exhausted" &&
    previewAfterJoin.rows[0].accepting === false,
  "preview reflects member count and an exhausted single-use invitation",
);

const memberView = await as(MEMBER, () =>
  db.query("select id from public.rooms where id = $1", [roomId]),
);
assert(memberView.rows.length === 1, "new member can read the room");

await expectError(
  as(THIRD, () => db.query("select public.accept_invitation($1)", [token])),
  "an exhausted single-use invitation is rejected",
);

await expectError(
  as(MEMBER, () =>
    db.query(
      `insert into public.room_invitations (room_id, token_hash, created_by, expires_at)
       values ($1, 'forged', $2, now() + interval '1 day')`,
      [roomId, MEMBER],
    ),
  ),
  "non-owner cannot create invitations",
);

const category = await db.query(
  "select id from public.expense_categories where name = 'Groceries'",
);
const cycle = await db.query(
  "select id from public.expense_cycles where room_id = $1",
  [roomId],
);
const cycleId = cycle.rows[0].id;

const expense = await as(OWNER, () =>
  db.query(
    `insert into public.expenses
       (room_id, cycle_id, title, amount, category_id, paid_by, expense_date, created_by)
     values ($1, $2, 'Groceries', 900.00, $3, $4, '2026-12-03', $4)
     returning id`,
    [roomId, cycleId, category.rows[0].id, OWNER],
  ),
);
const expenseId = expense.rows[0].id;
assert(Boolean(expenseId), "member can add an expense inside the active cycle");

await expectError(
  as(OWNER, () =>
    db.query(
      `insert into public.expenses
         (room_id, cycle_id, title, amount, category_id, paid_by, expense_date, created_by)
       values ($1, $2, 'Outside cycle', 10.00, $3, $4, '2027-01-10', $4)`,
      [roomId, cycleId, category.rows[0].id, OWNER],
    ),
  ),
  "expense date outside the cycle is rejected",
);

await expectError(
  as(MEMBER, () =>
    db.query(
      "insert into public.expense_splits (expense_id, user_id, share_amount) values ($1, $2, 900.00)",
      [expenseId, OWNER],
    ),
  ),
  "splits cannot be written directly through the API",
);

const memberExpenses = await as(MEMBER, () =>
  db.query("select id from public.expenses where room_id = $1", [roomId]),
);
assert(memberExpenses.rows.length === 1, "room members can read expenses");

const pendingSettlement = await db.query(
  `insert into public.settlements
     (room_id, cycle_id, from_user_id, to_user_id, suggested_amount)
   values ($1, $2, $3, $4, 100.00)
   returning id`,
  [roomId, cycleId, MEMBER, OWNER],
);
await db.query(
  `insert into public.settlement_payments (settlement_id, submitted_by, amount)
   values ($1, $2, 100.00)`,
  [pendingSettlement.rows[0].id, MEMBER],
);

await expectError(
  as(OWNER, () =>
    db.query("select public.close_expense_cycle($1)", [cycleId]),
  ),
  "a cycle with a submitted settlement payment cannot be closed",
);

await db.query(
  "update public.settlement_payments set status = 'rejected' where settlement_id = $1",
  [pendingSettlement.rows[0].id],
);

const closedCycle = await as(OWNER, () =>
  db.query("select public.close_expense_cycle($1) as room_id", [cycleId]),
);
assert(closedCycle.rows[0].room_id === roomId, "owner can close the active cycle");

const closedState = await db.query(
  "select status, closed_at from public.expense_cycles where id = $1",
  [cycleId],
);
assert(
  closedState.rows[0].status === "closed" &&
    closedState.rows[0].closed_at !== null,
  "closing a cycle writes its status and closed timestamp",
);

await expectError(
  as(OWNER, () =>
    db.query("select public.close_expense_cycle($1)", [cycleId]),
  ),
  "a closed cycle cannot be closed again",
);

const closedUpdate = await as(OWNER, () =>
  db.query("update public.expenses set title = 'Changed' where id = $1 returning id", [
    expenseId,
  ]),
);
assert(closedUpdate.rows.length === 0, "closed cycles are read-only for expenses");

const deactivated = await as(OWNER, () =>
  db.query(
    `update public.room_members
     set status = 'inactive', left_at = now()
     where room_id = $1 and user_id = $2 and role = 'member' and status = 'active'
     returning id`,
    [roomId, MEMBER],
  ),
);
assert(deactivated.rows.length === 1, "owner can deactivate a member");

const removedView = await as(MEMBER, () =>
  db.query("select id from public.rooms where id = $1", [roomId]),
);
assert(removedView.rows.length === 0, "deactivated members lose room access");

const ownerStillSeesMember = await as(OWNER, () =>
  db.query("select full_name from public.profiles where id = $1", [MEMBER]),
);
assert(
  ownerStillSeesMember.rows.length === 1,
  "owner can still read a deactivated member's profile",
);

const previewAfterLeave = await preview(token);
assert(
  previewAfterLeave.rows[0].member_count === 1,
  "preview member count drops after deactivation",
);

const selfDeactivate = await as(OWNER, () =>
  db.query(
    `update public.room_members
     set status = 'inactive', left_at = now()
     where room_id = $1 and user_id = $2 and role = 'member' and status = 'active'
     returning id`,
    [roomId, OWNER],
  ),
);
assert(selfDeactivate.rows.length === 0, "an owner cannot deactivate themselves");

const rejoinToken = "flatmate-test-invitation-token-0002";
const rejoinHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [rejoinToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at)
     values ($1, $2, $3, now() + interval '1 day')`,
    [roomId, rejoinHash.rows[0].hash, OWNER],
  ),
);

const rejoined = await as(MEMBER, () =>
  db.query("select public.accept_invitation($1) as room_id", [rejoinToken]),
);
assert(rejoined.rows[0].room_id === roomId, "a deactivated member can rejoin");

const rejoinedView = await as(MEMBER, () =>
  db.query("select id from public.rooms where id = $1", [roomId]),
);
assert(rejoinedView.rows.length === 1, "rejoined member regains room access");

// Phase 4: expense cycle management ---------------------------------------

await expectError(
  as(MEMBER, () =>
    db.query(
      "select public.create_expense_cycle($1, $2, $3, $4)",
      [roomId, "January 2027", "2027-01-01", "2027-01-31"],
    ),
  ),
  "non-owners cannot create a cycle",
);

await expectError(
  as(THIRD, () =>
    db.query(
      "select public.create_expense_cycle($1, $2, $3, $4)",
      [roomId, "January 2027", "2027-01-01", "2027-01-31"],
    ),
  ),
  "non-members cannot create a cycle",
);

await expectError(
  as(OWNER, () =>
    db.query(
      "select public.create_expense_cycle($1, $2, $3, $4)",
      [roomId, "   ", "2027-01-01", "2027-01-31"],
    ),
  ),
  "an empty cycle name is rejected",
);

await expectError(
  as(OWNER, () =>
    db.query(
      "select public.create_expense_cycle($1, $2, $3, $4)",
      [roomId, "Backwards", "2027-02-01", "2027-01-01"],
    ),
  ),
  "a cycle cannot end before it starts",
);

await expectError(
  as(OWNER, () =>
    db.query(
      "select public.create_expense_cycle($1, $2, $3, $4)",
      [roomId, "Overlap", "2026-12-20", "2027-01-10"],
    ),
  ),
  "cycle dates cannot overlap a previous cycle",
);

const nextCycleResult = await as(OWNER, () =>
  db.query(
    "select public.create_expense_cycle($1, $2, $3, $4) as cycle_id",
    [roomId, "January 2027", "2027-01-01", "2027-01-31"],
  ),
);
const nextCycleId = nextCycleResult.rows[0].cycle_id;
assert(
  Boolean(nextCycleId),
  "owner can create the next cycle after closing the current one",
);

const nextCycleState = await db.query(
  "select status from public.expense_cycles where id = $1",
  [nextCycleId],
);
assert(
  nextCycleState.rows[0].status === "active",
  "the new cycle starts active",
);

await expectError(
  as(OWNER, () =>
    db.query(
      "select public.create_expense_cycle($1, $2, $3, $4)",
      [roomId, "February 2027", "2027-02-01", "2027-02-28"],
    ),
  ),
  "only one active cycle is allowed per room",
);

const nextExpense = await as(OWNER, () =>
  db.query(
    `insert into public.expenses
       (room_id, cycle_id, title, amount, category_id, paid_by, expense_date, created_by)
     values ($1, $2, 'January groceries', 500.00, $3, $4, '2027-01-10', $4)
     returning id`,
    [roomId, nextCycleId, category.rows[0].id, OWNER],
  ),
);
assert(
  Boolean(nextExpense.rows[0].id),
  "expenses can be recorded in the new active cycle",
);

await expectError(
  as(MEMBER, () =>
    db.query("select public.close_expense_cycle($1)", [nextCycleId]),
  ),
  "non-owners cannot close a cycle",
);

const nextClosed = await as(OWNER, () =>
  db.query("select public.close_expense_cycle($1) as room_id", [nextCycleId]),
);
assert(
  nextClosed.rows[0].room_id === roomId,
  "owner can close the newly created cycle",
);

const nextClosedState = await db.query(
  "select status, closed_at from public.expense_cycles where id = $1",
  [nextCycleId],
);
assert(
  nextClosedState.rows[0].status === "closed" &&
    nextClosedState.rows[0].closed_at !== null,
  "the newly closed cycle records its closure",
);

await db.close();
console.log("\nAll database checks passed.");
