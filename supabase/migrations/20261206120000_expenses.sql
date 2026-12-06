-- Expense management
-- ---------------------------------------------------------------------------
-- Phase 5 additions. Expense rows and their splits are only written through
-- these security-definer functions so validation and the expense + split write
-- stay in one transaction. The authenticated role keeps read access to expenses
-- and splits, but loses direct INSERT/UPDATE/DELETE privileges.
--
-- Money is handled as numeric with at most two decimal places. Equal splits
-- use integer paise so the total always matches the expense amount exactly.

-- Shared amount validation. Kept as its own function so the create, update and
-- split-preparation paths all reject the same bad values with the same error.
create or replace function public.validate_expense_amount(p_amount numeric)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than zero'
      using errcode = '22023';
  end if;

  if p_amount <> round(p_amount, 2) then
    raise exception 'Amount must have at most two decimal places'
      using errcode = '22023';
  end if;

  if p_amount >= 10000000000 then
    raise exception 'Amount is too large' using errcode = '22023';
  end if;
end;
$$;

-- Keep the original expense validation, but allow a soft delete even when the
-- expense's payer has since left the room. Deleting the record no longer
-- depends on the payer still being active; creating or editing one still does.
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

  if new.deleted_at is null and not exists (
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

-- Validate and normalise split input.
create or replace function public.prepare_expense_splits(
  p_room_id uuid,
  p_amount numeric,
  p_split_type public.split_type,
  p_splits jsonb
)
returns table (user_id uuid, share_amount numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_paise bigint;
  v_base bigint;
  v_remainder bigint;
  v_sum numeric;
begin
  perform public.validate_expense_amount(p_amount);

  if p_split_type is null then
    raise exception 'Choose how to split this expense' using errcode = '22023';
  end if;

  if p_splits is null
     or jsonb_typeof(p_splits) <> 'array'
     or jsonb_array_length(p_splits) = 0 then
    raise exception 'Select at least one member to split with'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_splits) e
    where jsonb_typeof(e) <> 'object'
       or not (e ? 'user_id')
  ) then
    raise exception 'Invalid split data' using errcode = '22023';
  end if;

  if (
    select count(*)
    from jsonb_array_elements(p_splits) e
  ) <> (
    select count(distinct e ->> 'user_id')
    from jsonb_array_elements(p_splits) e
  ) then
    raise exception 'Each member can appear only once in the split'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_splits) e
    left join public.room_members m
      on m.room_id = p_room_id
     and m.user_id = (e ->> 'user_id')::uuid
     and m.status = 'active'
    where m.user_id is null
  ) then
    raise exception 'Every split participant must be an active member of this room'
      using errcode = '22023';
  end if;

  v_count := jsonb_array_length(p_splits);

  if p_split_type = 'equal' then
    -- Distribute the one-paisa remainder deterministically by member id.
    v_paise := round(p_amount * 100)::bigint;
    v_base := v_paise / v_count;
    v_remainder := v_paise % v_count;

    return query
    with participants as (
      select
        (e ->> 'user_id')::uuid as participant_id,
        row_number() over (order by (e ->> 'user_id')::uuid) as position
      from jsonb_array_elements(p_splits) e
    )
    select
      p.participant_id,
      (
        v_base
        + case when p.position <= v_remainder then 1 else 0 end
      )::numeric / 100
    from participants p;

    return;
  end if;

  -- Custom split: every share must be a non-negative amount with at most two
  -- decimal places, and the shares must add up to the expense amount exactly.
  if exists (
    select 1
    from jsonb_array_elements(p_splits) e
    where not (e ? 'share_amount')
       or (e ->> 'share_amount') is null
       or (e ->> 'share_amount') !~ '^\d+(\.\d{1,2})?$'
  ) then
    raise exception 'Enter a valid share amount for every selected member'
      using errcode = '22023';
  end if;

  select coalesce(sum((e ->> 'share_amount')::numeric), 0)
  into v_sum
  from jsonb_array_elements(p_splits) e;

  if v_sum <> p_amount then
    raise exception 'Split total must equal the expense amount'
      using errcode = '22023';
  end if;

  return query
  select
    (e ->> 'user_id')::uuid,
    (e ->> 'share_amount')::numeric
  from jsonb_array_elements(p_splits) e;
end;
$$;

-- Create an expense inside the room's active cycle.
create or replace function public.create_expense(
  p_room_id uuid,
  p_title text,
  p_amount numeric,
  p_category_id uuid,
  p_paid_by uuid,
  p_expense_date date,
  p_split_type public.split_type,
  p_description text default null,
  p_splits jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_title text := trim(coalesce(p_title, ''));
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_cycle public.expense_cycles;
  v_room_status public.room_status;
  v_expense_id uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  perform public.validate_expense_amount(p_amount);

  if not public.is_room_member(p_room_id, v_user) then
    raise exception 'Only active room members can record expenses'
      using errcode = '42501';
  end if;

  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'Expense title must be between 1 and 120 characters'
      using errcode = '22023';
  end if;

  if v_description is not null and char_length(v_description) > 500 then
    raise exception 'Description must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  select status
  into v_room_status
  from public.rooms
  where id = p_room_id;

  if not found or v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.expense_categories
    where id = p_category_id
  ) then
    raise exception 'Choose a valid category' using errcode = '22023';
  end if;

  if p_expense_date is null then
    raise exception 'Choose an expense date' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.room_members m
    where m.room_id = p_room_id
      and m.user_id = p_paid_by
      and m.status = 'active'
  ) then
    raise exception 'Payer must be an active member of this room'
      using errcode = '22023';
  end if;

  -- Lock the active cycle so it cannot close while this expense is written.
  select *
  into v_cycle
  from public.expense_cycles
  where room_id = p_room_id
    and status = 'active'
  for share;

  if not found then
    raise exception 'This room has no active expense cycle'
      using errcode = '22023';
  end if;

  if p_expense_date < v_cycle.start_date or p_expense_date > v_cycle.end_date then
    raise exception 'Expense date must fall inside the active cycle'
      using errcode = '22023';
  end if;

  insert into public.expenses (
    room_id,
    cycle_id,
    title,
    amount,
    category_id,
    paid_by,
    expense_date,
    split_type,
    description,
    created_by
  )
  values (
    p_room_id,
    v_cycle.id,
    v_title,
    p_amount,
    p_category_id,
    p_paid_by,
    p_expense_date,
    p_split_type,
    v_description,
    v_user
  )
  returning id into v_expense_id;

  insert into public.expense_splits (expense_id, user_id, share_amount)
  select v_expense_id, s.user_id, s.share_amount
  from public.prepare_expense_splits(
    p_room_id,
    p_amount,
    p_split_type,
    p_splits
  ) s;

  return v_expense_id;
end;
$$;

-- Update an expense and replace its splits atomically.
create or replace function public.update_expense(
  p_expense_id uuid,
  p_title text,
  p_amount numeric,
  p_category_id uuid,
  p_paid_by uuid,
  p_expense_date date,
  p_split_type public.split_type,
  p_description text default null,
  p_splits jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_title text := trim(coalesce(p_title, ''));
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_expense public.expenses;
  v_cycle public.expense_cycles;
  v_room_status public.room_status;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select *
  into v_expense
  from public.expenses
  where id = p_expense_id
  for update;

  if not found or v_expense.deleted_at is not null then
    raise exception 'This expense no longer exists' using errcode = '22023';
  end if;

  if v_expense.created_by <> v_user and v_expense.paid_by <> v_user then
    raise exception 'Only the person who created or paid for this expense can change it'
      using errcode = '42501';
  end if;

  if not public.is_room_member(v_expense.room_id, v_user) then
    raise exception 'Only active room members can change expenses'
      using errcode = '42501';
  end if;

  select status
  into v_room_status
  from public.rooms
  where id = v_expense.room_id;

  if not found or v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  select *
  into v_cycle
  from public.expense_cycles
  where id = v_expense.cycle_id
  for share;

  if not found or v_cycle.status <> 'active' then
    raise exception 'Expenses in a closed cycle are read-only'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.settlement_payments p
    join public.settlements s on s.id = p.settlement_id
    where s.cycle_id = v_cycle.id
      and p.status = 'confirmed'
  ) then
    raise exception 'Confirmed settlements make this expense read-only'
      using errcode = '22023';
  end if;

  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'Expense title must be between 1 and 120 characters'
      using errcode = '22023';
  end if;

  if v_description is not null and char_length(v_description) > 500 then
    raise exception 'Description must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.expense_categories
    where id = p_category_id
  ) then
    raise exception 'Choose a valid category' using errcode = '22023';
  end if;

  if p_expense_date is null then
    raise exception 'Choose an expense date' using errcode = '22023';
  end if;

  perform public.validate_expense_amount(p_amount);

  if p_expense_date < v_cycle.start_date or p_expense_date > v_cycle.end_date then
    raise exception 'Expense date must fall inside the active cycle'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.room_members m
    where m.room_id = v_expense.room_id
      and m.user_id = p_paid_by
      and m.status = 'active'
  ) then
    raise exception 'Payer must be an active member of this room'
      using errcode = '22023';
  end if;

  update public.expenses
  set
    title = v_title,
    amount = p_amount,
    category_id = p_category_id,
    paid_by = p_paid_by,
    expense_date = p_expense_date,
    split_type = p_split_type,
    description = v_description,
    updated_at = now()
  where id = v_expense.id;

  delete from public.expense_splits
  where expense_id = v_expense.id;

  insert into public.expense_splits (expense_id, user_id, share_amount)
  select v_expense.id, s.user_id, s.share_amount
  from public.prepare_expense_splits(
    v_expense.room_id,
    p_amount,
    p_split_type,
    p_splits
  ) s;

  return v_expense.room_id;
end;
$$;

-- Soft-delete an expense. The row and its splits stay for history.
create or replace function public.delete_expense(p_expense_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_expense public.expenses;
  v_cycle public.expense_cycles;
  v_room_status public.room_status;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select *
  into v_expense
  from public.expenses
  where id = p_expense_id
  for update;

  if not found or v_expense.deleted_at is not null then
    raise exception 'This expense no longer exists' using errcode = '22023';
  end if;

  if v_expense.created_by <> v_user and v_expense.paid_by <> v_user then
    raise exception 'Only the person who created or paid for this expense can delete it'
      using errcode = '42501';
  end if;

  if not public.is_room_member(v_expense.room_id, v_user) then
    raise exception 'Only active room members can change expenses'
      using errcode = '42501';
  end if;

  select status
  into v_room_status
  from public.rooms
  where id = v_expense.room_id;

  if not found or v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  select *
  into v_cycle
  from public.expense_cycles
  where id = v_expense.cycle_id
  for share;

  if not found or v_cycle.status <> 'active' then
    raise exception 'Expenses in a closed cycle are read-only'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.settlement_payments p
    join public.settlements s on s.id = p.settlement_id
    where s.cycle_id = v_cycle.id
      and p.status = 'confirmed'
  ) then
    raise exception 'Confirmed settlements make this expense read-only'
      using errcode = '22023';
  end if;

  update public.expenses
  set
    deleted_at = now(),
    updated_at = now()
  where id = v_expense.id;

  return v_expense.room_id;
end;
$$;

-- All expense and split writes go through the functions above.
revoke insert, update, delete on public.expenses from authenticated;
revoke insert, update, delete on public.expense_splits from authenticated;

drop policy if exists "expenses_insert_members" on public.expenses;
drop policy if exists "expenses_update_creator" on public.expenses;

revoke execute on function public.validate_expense_amount(numeric) from public, anon, authenticated;
revoke execute on function public.prepare_expense_splits(uuid, numeric, public.split_type, jsonb) from public, anon, authenticated;
revoke execute on function public.create_expense(uuid, text, numeric, uuid, uuid, date, public.split_type, text, jsonb) from public, anon;
revoke execute on function public.update_expense(uuid, text, numeric, uuid, uuid, date, public.split_type, text, jsonb) from public, anon;
revoke execute on function public.delete_expense(uuid) from public, anon;

grant execute on function public.create_expense(uuid, text, numeric, uuid, uuid, date, public.split_type, text, jsonb) to authenticated;
grant execute on function public.update_expense(uuid, text, numeric, uuid, uuid, date, public.split_type, text, jsonb) to authenticated;
grant execute on function public.delete_expense(uuid) to authenticated;
