-- FlatMate initial schema
-- ---------------------------------------------------------------------------
-- Phase 2: database foundation
--
-- Conventions
--   * UUID primary keys
--   * numeric(12,2) for money (never floating point)
--   * enums for finite status values
--   * RLS on every private table
--   * security-definer functions for multi-row financial operations
--
-- Apply with the Supabase CLI (`supabase db push`) or by pasting this file
-- into the SQL editor of a fresh Supabase project.
-- ---------------------------------------------------------------------------

-- Enums --------------------------------------------------------------------

create type public.room_status as enum ('active', 'archived');
create type public.member_role as enum ('owner', 'member');
create type public.member_status as enum ('active', 'inactive');
create type public.invitation_status as enum ('active', 'revoked', 'expired', 'exhausted');
create type public.cycle_status as enum ('active', 'closed');
create type public.split_type as enum ('equal', 'custom');
create type public.settlement_status as enum ('open', 'completed', 'cancelled');
create type public.payment_status as enum ('submitted', 'confirmed', 'rejected');

-- Tables -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (char_length(full_name) between 1 and 120),
  constraint profiles_avatar_url_length check (avatar_url is null or char_length(avatar_url) <= 2048)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  owner_id uuid not null references public.profiles (id) on delete restrict,
  max_members integer not null default 4,
  status public.room_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rooms_name_length check (char_length(trim(name)) between 1 and 80),
  constraint rooms_description_length check (description is null or char_length(description) <= 500),
  constraint rooms_max_members_range check (max_members between 2 and 20)
);

create table public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  status public.member_status not null default 'active',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  constraint room_members_unique_user unique (room_id, user_id)
);

create table public.room_invitations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  token_hash text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null,
  max_uses integer,
  use_count integer not null default 0,
  status public.invitation_status not null default 'active',
  created_at timestamptz not null default now(),
  constraint invitations_max_uses_positive check (max_uses is null or max_uses > 0),
  constraint invitations_use_count_non_negative check (use_count >= 0)
);

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  icon text,
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.expense_cycles (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  status public.cycle_status not null default 'active',
  created_by uuid not null references public.profiles (id) on delete restrict,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint cycles_name_length check (char_length(trim(name)) between 1 and 60),
  constraint cycles_date_order check (start_date <= end_date),
  constraint cycles_closed_at_consistent check (
    (status = 'active' and closed_at is null)
    or (status = 'closed' and closed_at is not null)
  )
);

-- Only one active cycle per room.
create unique index expense_cycles_one_active_per_room
  on public.expense_cycles (room_id)
  where status = 'active';

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  cycle_id uuid not null references public.expense_cycles (id) on delete restrict,
  title text not null,
  amount numeric(12, 2) not null,
  category_id uuid not null references public.expense_categories (id) on delete restrict,
  paid_by uuid not null references public.profiles (id) on delete restrict,
  expense_date date not null,
  split_type public.split_type not null default 'equal',
  description text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint expenses_title_length check (char_length(trim(title)) between 1 and 120),
  constraint expenses_amount_positive check (amount > 0),
  constraint expenses_description_length check (description is null or char_length(description) <= 500)
);

create table public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  share_amount numeric(12, 2) not null,
  created_at timestamptz not null default now(),
  constraint expense_splits_amount_non_negative check (share_amount >= 0),
  constraint expense_splits_unique_user unique (expense_id, user_id)
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  cycle_id uuid not null references public.expense_cycles (id) on delete restrict,
  from_user_id uuid not null references public.profiles (id) on delete restrict,
  to_user_id uuid not null references public.profiles (id) on delete restrict,
  suggested_amount numeric(12, 2) not null,
  status public.settlement_status not null default 'open',
  created_at timestamptz not null default now(),
  constraint settlements_amount_positive check (suggested_amount > 0),
  constraint settlements_distinct_members check (from_user_id <> to_user_id)
);

create table public.settlement_payments (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.settlements (id) on delete cascade,
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  amount numeric(12, 2) not null,
  payment_date date not null default current_date,
  note text,
  status public.payment_status not null default 'submitted',
  confirmed_by uuid references public.profiles (id) on delete restrict,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0),
  constraint payments_note_length check (note is null or char_length(note) <= 300),
  constraint payments_confirmation_consistent check (
    (status = 'confirmed' and confirmed_by is not null and confirmed_at is not null)
    or (status <> 'confirmed')
  )
);

create table public.opening_balances (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  cycle_id uuid not null references public.expense_cycles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(12, 2) not null,
  source_cycle_id uuid not null references public.expense_cycles (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint opening_balances_non_zero check (amount <> 0),
  constraint opening_balances_unique_member unique (cycle_id, user_id)
);

-- Indexes ------------------------------------------------------------------

create index room_members_user_idx on public.room_members (user_id);
create index room_members_room_status_idx on public.room_members (room_id, status);
create unique index room_members_one_active_owner_idx
  on public.room_members (room_id)
  where role = 'owner' and status = 'active';

create index room_invitations_room_idx on public.room_invitations (room_id);
create index room_invitations_expires_idx on public.room_invitations (expires_at);

create index expense_cycles_room_idx on public.expense_cycles (room_id, start_date desc);
create index expenses_room_cycle_idx on public.expenses (room_id, cycle_id);
create index expenses_room_date_idx on public.expenses (room_id, expense_date desc);
create index expenses_paid_by_idx on public.expenses (paid_by);
create index expenses_created_by_idx on public.expenses (created_by);
create index expense_splits_expense_idx on public.expense_splits (expense_id);
create index expense_splits_user_idx on public.expense_splits (user_id);

create index settlements_room_cycle_idx on public.settlements (room_id, cycle_id);
create index settlements_from_user_idx on public.settlements (from_user_id);
create index settlements_to_user_idx on public.settlements (to_user_id);
create index settlement_payments_settlement_idx on public.settlement_payments (settlement_id);
create index settlement_payments_submitted_by_idx on public.settlement_payments (submitted_by);

create index opening_balances_cycle_idx on public.opening_balances (cycle_id);

-- Updated-at triggers ------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger rooms_set_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- Profile creation ---------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_name := coalesce(v_name, nullif(split_part(new.email, '@', 1), ''), 'FlatMate member');

  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    left(v_name, 120),
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Membership helpers -------------------------------------------------------

create or replace function public.is_room_member(
  p_room_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members m
    where m.room_id = p_room_id
      and m.user_id = p_user_id
      and m.status = 'active'
  );
$$;

create or replace function public.is_room_owner(
  p_room_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members m
    where m.room_id = p_room_id
      and m.user_id = p_user_id
      and m.role = 'owner'
      and m.status = 'active'
  );
$$;

create or replace function public.shares_room_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members mine
    join public.room_members theirs on theirs.room_id = mine.room_id
    where mine.user_id = auth.uid()
      and mine.status = 'active'
      and theirs.user_id = p_user_id
      and theirs.status = 'active'
  );
$$;

create or replace function public.cycle_is_open(p_cycle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.expense_cycles c
    where c.id = p_cycle_id
      and c.status = 'active'
  );
$$;

-- Expense validation trigger ----------------------------------------------

create or replace function public.validate_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cycle public.expense_cycles;
begin
  select *
  into v_cycle
  from public.expense_cycles
  where id = new.cycle_id;

  if not found or v_cycle.room_id <> new.room_id then
    raise exception 'Expense cycle does not belong to this room'
      using errcode = '22023';
  end if;

  if new.expense_date < v_cycle.start_date or new.expense_date > v_cycle.end_date then
    raise exception 'Expense date must fall inside the selected cycle'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.room_members m
    where m.room_id = new.room_id
      and m.user_id = new.paid_by
      and m.status = 'active'
  ) then
    raise exception 'Payer must be an active member of the room'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

create trigger expenses_validate
  before insert or update on public.expenses
  for each row execute function public.validate_expense();

-- Room creation ------------------------------------------------------------

create or replace function public.create_room(
  p_name text,
  p_description text default null,
  p_max_members integer default 4,
  p_cycle_name text default null,
  p_start_date date default current_date,
  p_end_date date default (current_date + 30)
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_room_id uuid;
  v_name text := trim(coalesce(p_name, ''));
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Room name must be between 1 and 80 characters'
      using errcode = '22023';
  end if;

  if p_max_members < 2 or p_max_members > 20 then
    raise exception 'Member limit must be between 2 and 20'
      using errcode = '22023';
  end if;

  if p_start_date is null or p_end_date is null or p_start_date > p_end_date then
    raise exception 'Cycle start date must be on or before the end date'
      using errcode = '22023';
  end if;

  -- Make sure a profile exists even if the signup trigger was delayed.
  insert into public.profiles (id, full_name)
  select
    u.id,
    left(
      coalesce(
        nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
        split_part(u.email, '@', 1),
        'FlatMate member'
      ),
      120
    )
  from auth.users u
  where u.id = v_user
  on conflict (id) do nothing;

  if not exists (select 1 from public.profiles where id = v_user) then
    raise exception 'Profile not found for the signed-in user'
      using errcode = '23503';
  end if;

  insert into public.rooms (name, description, owner_id, max_members)
  values (v_name, nullif(trim(p_description), ''), v_user, p_max_members)
  returning id into v_room_id;

  insert into public.room_members (room_id, user_id, role, status)
  values (v_room_id, v_user, 'owner', 'active');

  insert into public.expense_cycles (room_id, name, start_date, end_date, created_by)
  values (
    v_room_id,
    coalesce(nullif(trim(p_cycle_name), ''), 'First cycle'),
    p_start_date,
    p_end_date,
    v_user
  );

  return v_room_id;
end;
$$;

-- Invitation acceptance ----------------------------------------------------

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invitation public.room_invitations;
  v_room public.rooms;
  v_active_count integer;
  v_token_hash text;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_token is null or char_length(p_token) < 20 then
    raise exception 'Invitation link is invalid' using errcode = '22023';
  end if;

  v_token_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');

  select *
  into v_invitation
  from public.room_invitations
  where token_hash = v_token_hash
  for update;

  if not found then
    raise exception 'Invitation link is invalid or has already been used'
      using errcode = '22023';
  end if;

  if v_invitation.status = 'active' and v_invitation.expires_at <= now() then
    update public.room_invitations
    set status = 'expired'
    where id = v_invitation.id;
    raise exception 'Invitation has expired' using errcode = '22023';
  end if;

  if v_invitation.status <> 'active' then
    raise exception 'Invitation is no longer active' using errcode = '22023';
  end if;

  if v_invitation.max_uses is not null and v_invitation.use_count >= v_invitation.max_uses then
    update public.room_invitations
    set status = 'exhausted'
    where id = v_invitation.id;
    raise exception 'Invitation has already been used' using errcode = '22023';
  end if;

  -- Lock the room row so two simultaneous joins cannot exceed capacity.
  select *
  into v_room
  from public.rooms
  where id = v_invitation.room_id
  for update;

  if not found or v_room.status <> 'active' then
    raise exception 'This room is not accepting members' using errcode = '22023';
  end if;

  -- Idempotent for existing active members.
  if exists (
    select 1
    from public.room_members
    where room_id = v_room.id
      and user_id = v_user
      and status = 'active'
  ) then
    return v_room.id;
  end if;

  select count(*)
  into v_active_count
  from public.room_members
  where room_id = v_room.id
    and status = 'active';

  if v_active_count >= v_room.max_members then
    raise exception 'This room is full' using errcode = '22023';
  end if;

  insert into public.room_members (room_id, user_id, role, status, joined_at, left_at)
  values (v_room.id, v_user, 'member', 'active', now(), null)
  on conflict (room_id, user_id) do update
    set status = 'active',
        role = 'member',
        joined_at = now(),
        left_at = null;

  update public.room_invitations
  set
    use_count = use_count + 1,
    status = case
      when max_uses is not null and use_count + 1 >= max_uses
        then 'exhausted'::public.invitation_status
      else status
    end
  where id = v_invitation.id;

  return v_room.id;
end;
$$;

-- Row Level Security -------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_invitations enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expense_cycles enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.settlements enable row level security;
alter table public.settlement_payments enable row level security;
alter table public.opening_balances enable row level security;

-- profiles
create policy "profiles_select_self_or_roommate"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.shares_room_with(id));

create policy "profiles_update_self"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- rooms
create policy "rooms_select_members"
  on public.rooms
  for select
  to authenticated
  using (public.is_room_member(id));

create policy "rooms_insert_owner"
  on public.rooms
  for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "rooms_update_owner"
  on public.rooms
  for update
  to authenticated
  using (public.is_room_owner(id))
  with check (public.is_room_owner(id));

-- room_members
create policy "members_select_room_members"
  on public.room_members
  for select
  to authenticated
  using (public.is_room_member(room_id));

create policy "members_insert_owner"
  on public.room_members
  for insert
  to authenticated
  with check (public.is_room_owner(room_id) and role = 'member');

create policy "members_update_owner"
  on public.room_members
  for update
  to authenticated
  using (public.is_room_owner(room_id) and role = 'member')
  with check (public.is_room_owner(room_id) and role = 'member');

-- room_invitations
create policy "invitations_select_owner"
  on public.room_invitations
  for select
  to authenticated
  using (public.is_room_owner(room_id));

create policy "invitations_insert_owner"
  on public.room_invitations
  for insert
  to authenticated
  with check (
    public.is_room_owner(room_id)
    and created_by = auth.uid()
  );

create policy "invitations_update_owner"
  on public.room_invitations
  for update
  to authenticated
  using (public.is_room_owner(room_id))
  with check (public.is_room_owner(room_id));

create policy "invitations_delete_owner"
  on public.room_invitations
  for delete
  to authenticated
  using (public.is_room_owner(room_id));

-- expense_categories (system-defined, read-only for members)
create policy "categories_select_authenticated"
  on public.expense_categories
  for select
  to authenticated
  using (true);

-- expense_cycles
create policy "cycles_select_members"
  on public.expense_cycles
  for select
  to authenticated
  using (public.is_room_member(room_id));

create policy "cycles_insert_owner"
  on public.expense_cycles
  for insert
  to authenticated
  with check (
    public.is_room_owner(room_id)
    and created_by = auth.uid()
  );

create policy "cycles_update_owner"
  on public.expense_cycles
  for update
  to authenticated
  using (public.is_room_owner(room_id))
  with check (public.is_room_owner(room_id));

-- expenses
create policy "expenses_select_members"
  on public.expenses
  for select
  to authenticated
  using (public.is_room_member(room_id));

create policy "expenses_insert_members"
  on public.expenses
  for insert
  to authenticated
  with check (
    public.is_room_member(room_id)
    and public.is_room_member(room_id, paid_by)
    and public.cycle_is_open(cycle_id)
    and created_by = auth.uid()
  );

create policy "expenses_update_creator"
  on public.expenses
  for update
  to authenticated
  using (
    public.is_room_member(room_id)
    and public.cycle_is_open(cycle_id)
    and created_by = auth.uid()
  )
  with check (
    public.is_room_member(room_id)
    and public.is_room_member(room_id, paid_by)
    and public.cycle_is_open(cycle_id)
    and created_by = auth.uid()
  );

-- expense_splits (written through trusted functions only)
create policy "splits_select_members"
  on public.expense_splits
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.expenses e
      where e.id = expense_splits.expense_id
        and public.is_room_member(e.room_id)
    )
  );

-- settlements
create policy "settlements_select_members"
  on public.settlements
  for select
  to authenticated
  using (public.is_room_member(room_id));

-- settlement_payments
create policy "payments_select_members"
  on public.settlement_payments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.settlements s
      where s.id = settlement_payments.settlement_id
        and public.is_room_member(s.room_id)
    )
  );

create policy "payments_insert_intended_payer"
  on public.settlement_payments
  for insert
  to authenticated
  with check (
    submitted_by = auth.uid()
    and status = 'submitted'
    and exists (
      select 1
      from public.settlements s
      where s.id = settlement_payments.settlement_id
        and s.from_user_id = auth.uid()
        and s.status = 'open'
        and public.is_room_member(s.room_id)
    )
  );

-- opening_balances
create policy "opening_balances_select_members"
  on public.opening_balances
  for select
  to authenticated
  using (public.is_room_member(room_id));

-- Grants -------------------------------------------------------------------

revoke all on all tables in schema public from anon;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Functions are security definer; expose only what the app calls.
revoke execute on function public.create_room(text, text, integer, text, date, date) from public, anon;
revoke execute on function public.accept_invitation(text) from public, anon;

grant execute on function public.create_room(text, text, integer, text, date, date) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;

grant execute on function public.is_room_member(uuid, uuid) to authenticated;
grant execute on function public.is_room_owner(uuid, uuid) to authenticated;
grant execute on function public.shares_room_with(uuid) to authenticated;
grant execute on function public.cycle_is_open(uuid) to authenticated;

-- System expense categories ------------------------------------------------

insert into public.expense_categories (name, icon, is_system)
values
  ('Groceries', 'shopping-basket', true),
  ('Rent', 'house', true),
  ('Electricity', 'zap', true),
  ('Water', 'droplet', true),
  ('Internet', 'wifi', true),
  ('Cleaning', 'spray-can', true),
  ('Food & Beverages', 'utensils-crossed', true),
  ('Maintenance', 'wrench', true),
  ('Transport', 'car', true),
  ('Other', 'circle-ellipsis', true)
on conflict (name) do nothing;
