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
const NONMEMBER = "44444444-4444-4444-8444-444444444444";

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

const expiredToken = "flatmate-test-invitation-expired-0002";
const expiredHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [expiredToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at)
     values ($1, $2, $3, now() - interval '1 day')`,
    [roomId, expiredHash.rows[0].hash, OWNER],
  ),
);
const expiredPreview = await preview(expiredToken);
assert(
  expiredPreview.rows.length === 1 &&
    expiredPreview.rows[0].status === "expired" &&
    expiredPreview.rows[0].accepting === false,
  "preview marks an expired invitation as expired",
);
await expectError(
  as(THIRD, () =>
    db.query("select public.accept_invitation($1)", [expiredToken]),
  ),
  "an expired invitation is rejected",
);

const revokedToken = "flatmate-test-invitation-revoked-0004";
const revokedHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [revokedToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at, status)
     values ($1, $2, $3, now() + interval '1 day', 'revoked')`,
    [roomId, revokedHash.rows[0].hash, OWNER],
  ),
);
const revokedPreview = await preview(revokedToken);
assert(
  revokedPreview.rows.length === 1 &&
    revokedPreview.rows[0].status === "revoked" &&
    revokedPreview.rows[0].accepting === false,
  "preview marks a revoked invitation as revoked",
);
await expectError(
  as(NONMEMBER, () =>
    db.query("select public.accept_invitation($1)", [revokedToken]),
  ),
  "a revoked invitation is rejected",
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
    `select public.create_expense(
       $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
     ) as id`,
    [
      roomId,
      "Groceries",
      "900.00",
      category.rows[0].id,
      OWNER,
      "2026-12-03",
      "equal",
      null,
      JSON.stringify([{ user_id: OWNER }]),
    ],
  ),
);
const expenseId = expense.rows[0].id;
assert(Boolean(expenseId), "member can add an expense inside the active cycle");

await expectError(
  as(OWNER, () =>
    db.query(
      `select public.create_expense(
         $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
       )`,
      [
        roomId,
        "Outside cycle",
        "10.00",
        category.rows[0].id,
        OWNER,
        "2027-01-10",
        "equal",
        null,
        JSON.stringify([{ user_id: OWNER }]),
      ],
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

await expectError(
  as(OWNER, () =>
    db.query(
      `select public.update_expense(
         $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
       )`,
      [
        expenseId,
        "Changed",
        "900.00",
        category.rows[0].id,
        OWNER,
        "2026-12-03",
        "equal",
        null,
        JSON.stringify([{ user_id: OWNER }]),
      ],
    ),
  ),
  "closed cycles are read-only for expenses",
);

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
    `select public.create_expense(
       $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
     ) as id`,
    [
      roomId,
      "January groceries",
      "500.00",
      category.rows[0].id,
      OWNER,
      "2027-01-10",
      "equal",
      null,
      JSON.stringify([{ user_id: OWNER }]),
    ],
  ),
);
const nextExpenseId = nextExpense.rows[0].id;
assert(
  Boolean(nextExpenseId),
  "expenses can be recorded in the new active cycle",
);

// Phase 5: expense management ----------------------------------------------

const paise = (value) => Math.round(Number(value) * 100);

// A third flatmate joins so equal-split rounding can be exercised with three
// participants. The room's maximum is three, so this also fills the room.
const thirdToken = "flatmate-test-invitation-token-0003";
const thirdHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [thirdToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at)
     values ($1, $2, $3, now() + interval '1 day')`,
    [roomId, thirdHash.rows[0].hash, OWNER],
  ),
);
const thirdJoined = await as(THIRD, () =>
  db.query("select public.accept_invitation($1) as room_id", [thirdToken]),
);
assert(
  thirdJoined.rows[0].room_id === roomId,
  "a third flatmate can join for split coverage",
);

const fullToken = "flatmate-test-invitation-full-0005";
const fullHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [fullToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at)
     values ($1, $2, $3, now() + interval '1 day')`,
    [roomId, fullHash.rows[0].hash, OWNER],
  ),
);
await expectError(
  as(NONMEMBER, () =>
    db.query("select public.accept_invitation($1)", [fullToken]),
  ),
  "room capacity is enforced when the room is full",
);
const fullPreview = await preview(fullToken);
assert(
  fullPreview.rows.length === 1 &&
    fullPreview.rows[0].member_count === 3 &&
    fullPreview.rows[0].accepting === false,
  "preview stops accepting invitations when the room is full",
);

function createExpenseAs(
  userId,
  {
    title = "Test expense",
    amount = "90.00",
    categoryId = category.rows[0].id,
    paidBy = userId,
    date = "2027-01-15",
    splitType = "equal",
    description = null,
    splits = [{ user_id: userId }],
  } = {},
) {
  return as(userId, () =>
    db.query(
      `select public.create_expense(
         $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
       ) as id`,
      [
        roomId,
        title,
        amount,
        categoryId,
        paidBy,
        date,
        splitType,
        description,
        JSON.stringify(splits),
      ],
    ),
  );
}

function updateExpenseAs(
  userId,
  expenseId,
  {
    title = "Updated expense",
    amount = "90.00",
    categoryId = category.rows[0].id,
    paidBy = userId,
    date = "2027-01-15",
    splitType = "equal",
    description = null,
    splits = [{ user_id: userId }],
  } = {},
) {
  return as(userId, () =>
    db.query(
      `select public.update_expense(
         $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
       ) as room_id`,
      [
        expenseId,
        title,
        amount,
        categoryId,
        paidBy,
        date,
        splitType,
        description,
        JSON.stringify(splits),
      ],
    ),
  );
}

async function splitRows(expenseId) {
  const result = await db.query(
    `select user_id, share_amount
     from public.expense_splits
     where expense_id = $1
     order by user_id`,
    [expenseId],
  );

  return result.rows;
}

// Equal splits --------------------------------------------------------------

const equalExpense = await createExpenseAs(OWNER, {
  title: "Three-way equal split",
  amount: "100.00",
  splitType: "equal",
  splits: [{ user_id: MEMBER }, { user_id: OWNER }, { user_id: THIRD }],
});
const equalExpenseId = equalExpense.rows[0].id;
assert(Boolean(equalExpenseId), "an equal expense can be created");

const equalSplits = await splitRows(equalExpenseId);
assert(
  equalSplits.length === 3 &&
    paise(equalSplits[0].share_amount) === 3334 &&
    paise(equalSplits[1].share_amount) === 3333 &&
    paise(equalSplits[2].share_amount) === 3333,
  "equal splits distribute the rounding paisa by member id",
);
assert(
  equalSplits.reduce((total, split) => total + paise(split.share_amount), 0) ===
    10000,
  "equal split shares add up to the expense amount exactly",
);

const tinyEqualExpense = await createExpenseAs(OWNER, {
  title: "Two paise split",
  amount: "0.02",
  splitType: "equal",
  splits: [{ user_id: THIRD }, { user_id: MEMBER }, { user_id: OWNER }],
});
const tinySplits = await splitRows(tinyEqualExpense.rows[0].id);
assert(
  tinySplits.reduce((total, split) => total + paise(split.share_amount), 0) ===
    2 &&
    tinySplits.filter((split) => paise(split.share_amount) === 1).length === 2,
  "tiny equal splits stay exact without gaining or losing paise",
);

// Custom splits -------------------------------------------------------------

const customExpense = await createExpenseAs(OWNER, {
  title: "Custom split",
  amount: "90.00",
  splitType: "custom",
  splits: [
    { user_id: OWNER, share_amount: "30.00" },
    { user_id: MEMBER, share_amount: "30.00" },
    { user_id: THIRD, share_amount: "30.00" },
  ],
});
const customExpenseId = customExpense.rows[0].id;
const customSplits = await splitRows(customExpenseId);
assert(
  customSplits.length === 3 &&
    customSplits.every((split) => paise(split.share_amount) === 3000),
  "custom split shares are stored exactly as entered",
);

const customExpenseRow = await as(OWNER, () =>
  db.query(
    "select amount, split_type from public.expenses where id = $1",
    [customExpenseId],
  ),
);
assert(
  paise(customExpenseRow.rows[0].amount) === 9000 &&
    customExpenseRow.rows[0].split_type === "custom",
  "an expense records its amount and split type",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Bad custom total",
    amount: "90.00",
    splitType: "custom",
    splits: [
      { user_id: OWNER, share_amount: "30.00" },
      { user_id: MEMBER, share_amount: "30.00" },
      { user_id: THIRD, share_amount: "29.99" },
    ],
  }),
  "custom shares that do not add up to the amount are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Negative custom share",
    amount: "10.00",
    splitType: "custom",
    splits: [
      { user_id: OWNER, share_amount: "11.00" },
      { user_id: MEMBER, share_amount: "-1.00" },
    ],
  }),
  "negative custom shares are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Too precise custom share",
    amount: "10.00",
    splitType: "custom",
    splits: [
      { user_id: OWNER, share_amount: "5.001" },
      { user_id: MEMBER, share_amount: "4.999" },
    ],
  }),
  "custom shares with more than two decimal places are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Missing custom share",
    amount: "10.00",
    splitType: "custom",
    splits: [{ user_id: OWNER, share_amount: "10.00" }, { user_id: MEMBER }],
  }),
  "a missing custom share is rejected",
);

// Invalid input -------------------------------------------------------------

await expectError(
  createExpenseAs(OWNER, {
    title: "Zero amount",
    amount: "0.00",
    splits: [{ user_id: OWNER }],
  }),
  "zero amounts are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Negative amount",
    amount: "-10.00",
    splits: [{ user_id: OWNER }],
  }),
  "negative amounts are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Too precise amount",
    amount: "10.001",
    splits: [{ user_id: OWNER }],
  }),
  "amounts with more than two decimal places are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Too large",
    amount: "10000000000.00",
    splits: [{ user_id: OWNER }],
  }),
  "amounts beyond the supported range are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "No participants",
    amount: "10.00",
    splits: [],
  }),
  "an expense with no split participants is rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Duplicate participant",
    amount: "10.00",
    splits: [{ user_id: OWNER }, { user_id: OWNER }],
  }),
  "duplicate split participants are rejected",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Non-member participant",
    amount: "10.00",
    splits: [{ user_id: NONMEMBER }],
  }),
  "non-members cannot be split participants",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Non-member payer",
    amount: "10.00",
    paidBy: NONMEMBER,
    splits: [{ user_id: OWNER }],
  }),
  "the payer must be an active room member",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Bad category",
    amount: "10.00",
    categoryId: NONMEMBER,
    splits: [{ user_id: OWNER }],
  }),
  "expenses require a valid category",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "Outside January",
    amount: "10.00",
    date: "2026-12-15",
    splits: [{ user_id: OWNER }],
  }),
  "expenses must be dated inside the active cycle",
);

await expectError(
  createExpenseAs(NONMEMBER, {
    title: "Non-member expense",
    amount: "10.00",
    splits: [{ user_id: NONMEMBER }],
  }),
  "non-members cannot create expenses",
);

await expectError(
  as(OWNER, () =>
    db.query(
      `insert into public.expenses
         (room_id, cycle_id, title, amount, category_id, paid_by, expense_date, created_by)
       values ($1, $2, 'Direct insert', 10.00, $3, $4, '2027-01-20', $4)`,
      [roomId, nextCycleId, category.rows[0].id, OWNER],
    ),
  ),
  "expenses cannot be inserted directly through the API",
);

await expectError(
  as(OWNER, () =>
    db.query(
      "update public.expenses set title = 'Direct update' where id = $1",
      [nextExpenseId],
    ),
  ),
  "expenses cannot be updated directly through the API",
);

await expectError(
  as(OWNER, () =>
    db.query("delete from public.expenses where id = $1", [nextExpenseId]),
  ),
  "expenses cannot be deleted directly through the API",
);

const nonMemberExpenseView = await as(NONMEMBER, () =>
  db.query("select id from public.expenses where id = $1", [equalExpenseId]),
);
assert(
  nonMemberExpenseView.rows.length === 0,
  "non-members cannot read room expenses",
);

// Updates -------------------------------------------------------------------

await expectError(
  updateExpenseAs(MEMBER, equalExpenseId, {
    title: "Unauthorised change",
    amount: "100.00",
    paidBy: OWNER,
    splits: [{ user_id: OWNER }, { user_id: MEMBER }, { user_id: THIRD }],
  }),
  "members who did not create or pay for an expense cannot change it",
);

const updatedExpense = await updateExpenseAs(OWNER, equalExpenseId, {
  title: "Updated custom split",
  amount: "60.00",
  splitType: "custom",
  splits: [
    { user_id: OWNER, share_amount: "20.00" },
    { user_id: MEMBER, share_amount: "20.00" },
    { user_id: THIRD, share_amount: "20.00" },
  ],
});
assert(
  updatedExpense.rows[0].room_id === roomId,
  "the creator can update an expense",
);

const updatedSplits = await splitRows(equalExpenseId);
const updatedRow = await as(OWNER, () =>
  db.query(
    "select title, amount, split_type from public.expenses where id = $1",
    [equalExpenseId],
  ),
);
assert(
  updatedRow.rows[0].title === "Updated custom split" &&
    paise(updatedRow.rows[0].amount) === 6000 &&
    updatedRow.rows[0].split_type === "custom" &&
    updatedSplits.length === 3 &&
    updatedSplits.every((split) => paise(split.share_amount) === 2000),
  "updating an expense replaces its splits as a set",
);

await expectError(
  updateExpenseAs(OWNER, equalExpenseId, {
    title: "Broken update",
    amount: "60.00",
    splitType: "custom",
    splits: [
      { user_id: OWNER, share_amount: "10.00" },
      { user_id: MEMBER, share_amount: "10.00" },
      { user_id: THIRD, share_amount: "10.00" },
    ],
  }),
  "an update whose splits do not add up is rejected",
);

const unchangedRow = await as(OWNER, () =>
  db.query(
    "select title, amount, split_type from public.expenses where id = $1",
    [equalExpenseId],
  ),
);
const unchangedSplits = await splitRows(equalExpenseId);
assert(
  unchangedRow.rows[0].title === "Updated custom split" &&
    paise(unchangedRow.rows[0].amount) === 6000 &&
    unchangedSplits.length === 3 &&
    unchangedSplits.every((split) => paise(split.share_amount) === 2000),
  "a rejected update leaves the expense and splits untouched",
);

await expectError(
  updateExpenseAs(OWNER, equalExpenseId, {
    title: "Outside cycle",
    amount: "60.00",
    date: "2027-02-01",
    splits: [{ user_id: OWNER }],
  }),
  "an update cannot move an expense outside its cycle",
);

const payerCreated = await createExpenseAs(OWNER, {
  title: "Created by owner, paid by member",
  amount: "9.00",
  paidBy: MEMBER,
  splits: [{ user_id: OWNER }],
});
const payerExpenseId = payerCreated.rows[0].id;
const payerUpdate = await updateExpenseAs(MEMBER, payerExpenseId, {
  title: "Payer updated",
  amount: "9.00",
  paidBy: MEMBER,
  splits: [{ user_id: OWNER }],
});
assert(
  payerUpdate.rows[0].room_id === roomId,
  "the payer can update an expense",
);

// Soft delete ---------------------------------------------------------------

await expectError(
  as(MEMBER, () =>
    db.query("select public.delete_expense($1)", [equalExpenseId]),
  ),
  "members who did not create or pay for an expense cannot delete it",
);

const deleted = await as(OWNER, () =>
  db.query("select public.delete_expense($1) as room_id", [equalExpenseId]),
);
assert(
  deleted.rows[0].room_id === roomId,
  "the creator can soft-delete an expense",
);

const deletedRow = await db.query(
  "select deleted_at from public.expenses where id = $1",
  [equalExpenseId],
);
assert(
  deletedRow.rows.length === 1 && deletedRow.rows[0].deleted_at !== null,
  "soft-deleted expenses keep their row and gain a deleted timestamp",
);

await expectError(
  as(OWNER, () =>
    db.query("select public.delete_expense($1)", [equalExpenseId]),
  ),
  "an expense cannot be deleted twice",
);

await expectError(
  updateExpenseAs(OWNER, equalExpenseId, {
    title: "Edit after delete",
    amount: "60.00",
    splits: [{ user_id: OWNER }],
  }),
  "a soft-deleted expense cannot be updated",
);

// Confirmed settlements make the cycle read-only ----------------------------

const settlementExpense = await createExpenseAs(OWNER, {
  title: "Settlement-locked expense",
  amount: "40.00",
  splits: [{ user_id: OWNER }, { user_id: MEMBER }],
});
const settlementExpenseId = settlementExpense.rows[0].id;

const confirmedSettlement = await db.query(
  `insert into public.settlements
     (room_id, cycle_id, from_user_id, to_user_id, suggested_amount, status)
   values ($1, $2, $3, $4, 20.00, 'completed')
   returning id`,
  [roomId, nextCycleId, MEMBER, OWNER],
);
await db.query(
  `insert into public.settlement_payments
     (settlement_id, submitted_by, amount, status, confirmed_by, confirmed_at)
   values ($1, $2, 20.00, 'confirmed', $3, now())`,
  [confirmedSettlement.rows[0].id, MEMBER, OWNER],
);

await expectError(
  updateExpenseAs(OWNER, settlementExpenseId, {
    title: "Blocked by settlement",
    amount: "40.00",
    splits: [{ user_id: OWNER }, { user_id: MEMBER }],
  }),
  "confirmed settlements make expenses read-only",
);

await expectError(
  as(OWNER, () =>
    db.query("select public.delete_expense($1)", [settlementExpenseId]),
  ),
  "confirmed settlements block expense deletion",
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

await expectError(
  as(OWNER, () =>
    db.query("select public.delete_expense($1)", [nextExpenseId]),
  ),
  "closed cycles are read-only for expense deletion",
);

await expectError(
  createExpenseAs(OWNER, {
    title: "After close",
    amount: "10.00",
    date: "2027-01-05",
    splits: [{ user_id: OWNER }],
  }),
  "expenses cannot be added when no cycle is active",
);

// Soft deletion must still work after the payer leaves ----------------------

const febCycle = await as(OWNER, () =>
  db.query(
    "select public.create_expense_cycle($1, $2, $3, $4) as cycle_id",
    [roomId, "February 2027", "2027-02-01", "2027-02-28"],
  ),
);
assert(
  Boolean(febCycle.rows[0].cycle_id),
  "owner can create a later cycle for delete coverage",
);

const payerLeftExpense = await createExpenseAs(OWNER, {
  title: "Paid by a member who leaves",
  amount: "12.00",
  paidBy: MEMBER,
  date: "2027-02-05",
  splits: [{ user_id: OWNER }],
});

await as(OWNER, () =>
  db.query(
    `update public.room_members
     set status = 'inactive', left_at = now()
     where room_id = $1 and user_id = $2 and role = 'member' and status = 'active'
     returning id`,
    [roomId, MEMBER],
  ),
);

const deletedAfterLeave = await as(OWNER, () =>
  db.query("select public.delete_expense($1) as room_id", [
    payerLeftExpense.rows[0].id,
  ]),
);
assert(
  deletedAfterLeave.rows[0].room_id === roomId,
  "an expense can be soft-deleted after its payer leaves the room",
);

// Phase 7: manual settlements ------------------------------------------------

const clock = await db.query(`
  select
    current_date::text as today,
    date_trunc('month', current_date)::date::text as start_date,
    (date_trunc('month', current_date) + interval '1 month - 1 day')::date::text as end_date,
    (current_date + 1)::text as tomorrow
`);
const today = clock.rows[0].today;
const monthStart = clock.rows[0].start_date;
const monthEnd = clock.rows[0].end_date;
const tomorrow = clock.rows[0].tomorrow;

const settleRoomCreated = await as(OWNER, () =>
  db.query(
    "select public.create_room($1, $2, $3, $4, $5, $6) as room_id",
    [
      "Settlement Flat",
      "Settlement flow coverage",
      2,
      "Settlement Cycle",
      monthStart,
      monthEnd,
    ],
  ),
);
const settleRoomId = settleRoomCreated.rows[0].room_id;
assert(Boolean(settleRoomId), "a room can be created for settlement coverage");

const settleCycle = await db.query(
  "select id from public.expense_cycles where room_id = $1 and status = 'active'",
  [settleRoomId],
);
const settleCycleId = settleCycle.rows[0].id;

const settleToken = "flatmate-settlement-invitation-token-0001";
const settleHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [settleToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at)
     values ($1, $2, $3, now() + interval '1 day')`,
    [settleRoomId, settleHash.rows[0].hash, OWNER],
  ),
);
await as(MEMBER, () =>
  db.query("select public.accept_invitation($1)", [settleToken]),
);

const settleExpense = await as(OWNER, () =>
  db.query(
    `select public.create_expense(
       $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
     ) as id`,
    [
      settleRoomId,
      "Shared rent",
      "100.00",
      category.rows[0].id,
      OWNER,
      today,
      "equal",
      null,
      JSON.stringify([{ user_id: OWNER }, { user_id: MEMBER }]),
    ],
  ),
);
assert(
  Boolean(settleExpense.rows[0].id),
  "an expense creates a settlement balance to cover",
);

async function memberRemainingPaise(cycleId, userId) {
  const result = await db.query(
    "select public.cycle_member_remaining($1, $2) as amount",
    [cycleId, userId],
  );

  return paise(result.rows[0].amount);
}

assert(
  (await memberRemainingPaise(settleCycleId, OWNER)) === 5000 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === -5000,
  "cycle_member_remaining matches the expense and split ledger",
);

function submitSettlementAs(
  userId,
  {
    room = settleRoomId,
    cycle = settleCycleId,
    from = userId,
    to,
    amount = "10.00",
    date = today,
    note = null,
  } = {},
) {
  return as(userId, () =>
    db.query(
      `select public.submit_settlement_payment(
         $1, $2, $3, $4, $5, $6, $7
       ) as payment_id`,
      [room, cycle, from, to, amount, date, note],
    ),
  );
}

function confirmSettlementAs(userId, paymentId) {
  return as(userId, () =>
    db.query("select public.confirm_settlement_payment($1) as payment_id", [
      paymentId,
    ]),
  );
}

function rejectSettlementAs(userId, paymentId) {
  return as(userId, () =>
    db.query("select public.reject_settlement_payment($1) as payment_id", [
      paymentId,
    ]),
  );
}

await expectError(
  submitSettlementAs(MEMBER, { from: OWNER, to: MEMBER }),
  "only the intended payer can submit a settlement payment",
);

await expectError(
  submitSettlementAs(THIRD, { from: THIRD, to: OWNER }),
  "non-members cannot submit settlement payments",
);

await expectError(
  submitSettlementAs(MEMBER, { to: OWNER, date: tomorrow }),
  "a settlement payment date cannot be in the future",
);

await expectError(
  submitSettlementAs(MEMBER, { to: OWNER, amount: "60.00" }),
  "a settlement payment cannot exceed the outstanding balance",
);

await expectError(
  submitSettlementAs(MEMBER, { to: OWNER, amount: "10.001" }),
  "settlement amounts with more than two decimal places are rejected",
);

const firstPayment = await submitSettlementAs(MEMBER, {
  to: OWNER,
  amount: "20.00",
  note: "UPI transfer",
});
const firstPaymentId = firstPayment.rows[0].payment_id;
const firstPaymentRow = await db.query(
  `select p.status, p.submitted_by, p.note, s.suggested_amount, s.status as settlement_status
   from public.settlement_payments p
   join public.settlements s on s.id = p.settlement_id
   where p.id = $1`,
  [firstPaymentId],
);
assert(
  firstPaymentRow.rows[0].status === "submitted" &&
    firstPaymentRow.rows[0].submitted_by === MEMBER &&
    firstPaymentRow.rows[0].note === "UPI transfer" &&
    paise(firstPaymentRow.rows[0].suggested_amount) === 5000 &&
    firstPaymentRow.rows[0].settlement_status === "open",
  "the payer can submit a partial settlement payment",
);

assert(
  (await memberRemainingPaise(settleCycleId, OWNER)) === 5000 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === -5000,
  "a submitted payment does not change confirmed balances",
);

await expectError(
  submitSettlementAs(MEMBER, { to: OWNER, amount: "40.00" }),
  "pending payments count towards the settlement limit",
);

await expectError(
  confirmSettlementAs(MEMBER, firstPaymentId),
  "the payer cannot confirm their own settlement payment",
);

const firstConfirmed = await confirmSettlementAs(OWNER, firstPaymentId);
assert(
  firstConfirmed.rows[0].payment_id === firstPaymentId,
  "the intended receiver can confirm a settlement payment",
);

const firstConfirmedRow = await db.query(
  "select status, confirmed_by, confirmed_at from public.settlement_payments where id = $1",
  [firstPaymentId],
);
assert(
  firstConfirmedRow.rows[0].status === "confirmed" &&
    firstConfirmedRow.rows[0].confirmed_by === OWNER &&
    firstConfirmedRow.rows[0].confirmed_at !== null,
  "confirmation records the receiver and timestamp",
);

assert(
  (await memberRemainingPaise(settleCycleId, OWNER)) === 3000 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === -3000,
  "confirmation reduces both sides by the payment amount exactly once",
);

const confirmedAt = firstConfirmedRow.rows[0].confirmed_at;
const repeatedConfirm = await confirmSettlementAs(OWNER, firstPaymentId);
assert(
  repeatedConfirm.rows[0].payment_id === firstPaymentId &&
    (await memberRemainingPaise(settleCycleId, OWNER)) === 3000 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === -3000,
  "confirming the same payment again is idempotent",
);

const repeatedRow = await db.query(
  "select confirmed_at from public.settlement_payments where id = $1",
  [firstPaymentId],
);
assert(
  String(repeatedRow.rows[0].confirmed_at) === String(confirmedAt),
  "idempotent confirmation keeps the original confirmation timestamp",
);

await expectError(
  rejectSettlementAs(OWNER, firstPaymentId),
  "a confirmed payment cannot be rejected",
);

const secondPayment = await submitSettlementAs(MEMBER, {
  to: OWNER,
  amount: "10.00",
});
const secondPaymentId = secondPayment.rows[0].payment_id;
await confirmSettlementAs(OWNER, secondPaymentId);
assert(
  (await memberRemainingPaise(settleCycleId, OWNER)) === 2000 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === -2000,
  "partial payments accumulate against the same settlement",
);

const rejectedPayment = await submitSettlementAs(MEMBER, {
  to: OWNER,
  amount: "5.00",
  note: "Not received",
});
const rejectedPaymentId = rejectedPayment.rows[0].payment_id;
await rejectSettlementAs(OWNER, rejectedPaymentId);

const rejectedRow = await db.query(
  "select status, confirmed_by, confirmed_at from public.settlement_payments where id = $1",
  [rejectedPaymentId],
);
assert(
  rejectedRow.rows[0].status === "rejected" &&
    rejectedRow.rows[0].confirmed_by === OWNER &&
    rejectedRow.rows[0].confirmed_at !== null,
  "the receiver can reject a payment and the decision is recorded",
);

assert(
  (await memberRemainingPaise(settleCycleId, OWNER)) === 2000 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === -2000,
  "a rejected payment does not change balances",
);

const pendingPayment = await submitSettlementAs(MEMBER, {
  to: OWNER,
  amount: "5.00",
});
const pendingPaymentId = pendingPayment.rows[0].payment_id;

await expectError(
  rejectSettlementAs(MEMBER, pendingPaymentId),
  "the payer cannot reject their own settlement payment",
);

await expectError(
  as(OWNER, () =>
    db.query("select public.close_expense_cycle($1)", [settleCycleId]),
  ),
  "a cycle with a pending settlement payment cannot close",
);

await rejectSettlementAs(OWNER, pendingPaymentId);

const settledCycleClosed = await as(OWNER, () =>
  db.query("select public.close_expense_cycle($1) as room_id", [
    settleCycleId,
  ]),
);
assert(
  settledCycleClosed.rows[0].room_id === settleRoomId,
  "a cycle can close once no settlement payment is pending",
);

const closedCyclePayment = await submitSettlementAs(MEMBER, {
  to: OWNER,
  amount: "20.00",
  note: "Settled after cycle close",
});
const closedCyclePaymentId = closedCyclePayment.rows[0].payment_id;
assert(
  Boolean(closedCyclePaymentId),
  "outstanding balances in a closed cycle can still be settled",
);

await confirmSettlementAs(OWNER, closedCyclePaymentId);
assert(
  (await memberRemainingPaise(settleCycleId, OWNER)) === 0 &&
    (await memberRemainingPaise(settleCycleId, MEMBER)) === 0,
  "a final confirmed payment clears both member balances",
);

const completedSettlement = await db.query(
  "select id, status from public.settlements where cycle_id = $1 and from_user_id = $2 and to_user_id = $3",
  [settleCycleId, MEMBER, OWNER],
);
assert(
  completedSettlement.rows[0].status === "completed",
  "a fully paid settlement is marked completed",
);

await expectError(
  submitSettlementAs(MEMBER, { to: OWNER, amount: "1.00" }),
  "a settled member cannot overpay a completed balance",
);

const paymentHistory = await db.query(
  `select p.status, count(*)::int as count
   from public.settlement_payments p
   join public.settlements s on s.id = p.settlement_id
   where s.cycle_id = $1
   group by p.status
   order by p.status`,
  [settleCycleId],
);
const historyByStatus = new Map(
  paymentHistory.rows.map((row) => [row.status, row.count]),
);
assert(
  historyByStatus.get("confirmed") === 3 &&
    historyByStatus.get("rejected") === 2,
  "confirmed and rejected settlement history is preserved",
);

const completedSettlementId = completedSettlement.rows[0].id;

await expectError(
  as(MEMBER, () =>
    db.query(
      `insert into public.settlement_payments
         (settlement_id, submitted_by, amount, status)
       values ($1, $2, 1.00, 'submitted')`,
      [completedSettlementId, MEMBER],
    ),
  ),
  "settlement payments cannot be inserted directly through the API",
);

await expectError(
  as(OWNER, () =>
    db.query(
      "update public.settlement_payments set amount = 1.00 where id = $1",
      [closedCyclePaymentId],
    ),
  ),
  "settlement payments cannot be updated directly through the API",
);

await expectError(
  as(OWNER, () =>
    db.query(
      `insert into public.settlements
         (room_id, cycle_id, from_user_id, to_user_id, suggested_amount, status)
       values ($1, $2, $3, $4, 1.00, 'open')`,
      [settleRoomId, settleCycleId, MEMBER, OWNER],
    ),
  ),
  "settlements cannot be inserted directly through the API",
);

// Confirmation re-checks the live balance, not the snapshot at submission
// time. A pending payment that has become too large must fail cleanly and
// leave both the payment and balances untouched.
const guardRoomCreated = await as(OWNER, () =>
  db.query(
    "select public.create_room($1, $2, $3, $4, $5, $6) as room_id",
    [
      "Settlement Guard Flat",
      "Confirm-time overpayment coverage",
      2,
      "Guard Cycle",
      monthStart,
      monthEnd,
    ],
  ),
);
const guardRoomId = guardRoomCreated.rows[0].room_id;
const guardCycle = await db.query(
  "select id from public.expense_cycles where room_id = $1 and status = 'active'",
  [guardRoomId],
);
const guardCycleId = guardCycle.rows[0].id;

const guardToken = "flatmate-settlement-invitation-token-0002";
const guardHash = await db.query(
  "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash",
  [guardToken],
);
await as(OWNER, () =>
  db.query(
    `insert into public.room_invitations
       (room_id, token_hash, created_by, expires_at)
     values ($1, $2, $3, now() + interval '1 day')`,
    [guardRoomId, guardHash.rows[0].hash, OWNER],
  ),
);
await as(MEMBER, () =>
  db.query("select public.accept_invitation($1)", [guardToken]),
);

await as(OWNER, () =>
  db.query(
    `select public.create_expense(
       $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
     )`,
    [
      guardRoomId,
      "Shared deposit",
      "100.00",
      category.rows[0].id,
      OWNER,
      today,
      "equal",
      null,
      JSON.stringify([{ user_id: OWNER }, { user_id: MEMBER }]),
    ],
  ),
);

const guardPayment = await submitSettlementAs(MEMBER, {
  room: guardRoomId,
  cycle: guardCycleId,
  from: MEMBER,
  to: OWNER,
  amount: "40.00",
});
const guardPaymentId = guardPayment.rows[0].payment_id;

// MEMBER pays for a shared purchase, reducing the outstanding debt to ₹10
// while the ₹40 payment is still awaiting confirmation.
await as(MEMBER, () =>
  db.query(
    `select public.create_expense(
       $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
     )`,
    [
      guardRoomId,
      "Shared groceries",
      "80.00",
      category.rows[0].id,
      MEMBER,
      today,
      "equal",
      null,
      JSON.stringify([{ user_id: OWNER }, { user_id: MEMBER }]),
    ],
  ),
);

await expectError(
  confirmSettlementAs(OWNER, guardPaymentId),
  "confirmation is rejected when the live balance no longer covers the payment",
);

const guardPaymentRow = await db.query(
  "select status from public.settlement_payments where id = $1",
  [guardPaymentId],
);
assert(
  guardPaymentRow.rows[0].status === "submitted",
  "a failed confirmation leaves the payment pending",
);
assert(
  (await memberRemainingPaise(guardCycleId, OWNER)) === 1000 &&
    (await memberRemainingPaise(guardCycleId, MEMBER)) === -1000,
  "a failed confirmation does not change balances",
);

await db.close();
console.log("\nAll database checks passed.");
