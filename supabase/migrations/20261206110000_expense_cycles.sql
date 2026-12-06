-- Expense cycle management
-- ---------------------------------------------------------------------------
-- Phase 4 additions. Cycle creation and closure run through security-definer
-- functions so overlap, capacity, ownership and in-flight settlement checks
-- stay transactional and cannot be bypassed by the client.

-- Create the next active cycle for a room.
create or replace function public.create_expense_cycle(
  p_room_id uuid,
  p_name text,
  p_start_date date,
  p_end_date date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p_name, ''));
  v_room_status public.room_status;
  v_cycle_id uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.is_room_owner(p_room_id, v_user) then
    raise exception 'Only the room owner can create expense cycles'
      using errcode = '42501';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'Cycle name must be between 1 and 60 characters'
      using errcode = '22023';
  end if;

  if p_start_date is null or p_end_date is null then
    raise exception 'Cycle start and end dates are required'
      using errcode = '22023';
  end if;

  if p_start_date > p_end_date then
    raise exception 'Cycle end date must be on or after the start date'
      using errcode = '22023';
  end if;

  -- Lock the room for the duration of the transaction so concurrent cycle
  -- creation cannot race past the checks below.
  select status
  into v_room_status
  from public.rooms
  where id = p_room_id
  for update;

  if not found or v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.expense_cycles
    where room_id = p_room_id
      and status = 'active'
  ) then
    raise exception 'Close the current cycle before creating a new one'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.expense_cycles
    where room_id = p_room_id
      and start_date <= p_end_date
      and end_date >= p_start_date
  ) then
    raise exception 'Cycle dates overlap an existing cycle'
      using errcode = '22023';
  end if;

  insert into public.expense_cycles (
    room_id,
    name,
    start_date,
    end_date,
    created_by
  )
  values (
    p_room_id,
    v_name,
    p_start_date,
    p_end_date,
    v_user
  )
  returning id into v_cycle_id;

  return v_cycle_id;
end;
$$;

-- Close the active cycle. Returns the room id for convenient revalidation.
create or replace function public.close_expense_cycle(p_cycle_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_cycle public.expense_cycles;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select *
  into v_cycle
  from public.expense_cycles
  where id = p_cycle_id
  for update;

  if not found then
    raise exception 'Expense cycle not found' using errcode = '22023';
  end if;

  if not public.is_room_owner(v_cycle.room_id, v_user) then
    raise exception 'Only the room owner can close expense cycles'
      using errcode = '42501';
  end if;

  if v_cycle.status <> 'active' then
    raise exception 'This cycle is already closed' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.settlement_payments p
    join public.settlements s on s.id = p.settlement_id
    where s.cycle_id = v_cycle.id
      and p.status = 'submitted'
  ) then
    raise exception 'Resolve submitted settlement payments before closing this cycle'
      using errcode = '22023';
  end if;

  update public.expense_cycles
  set
    status = 'closed',
    closed_at = now()
  where id = v_cycle.id;

  return v_cycle.room_id;
end;
$$;

revoke execute on function public.create_expense_cycle(uuid, text, date, date) from public, anon;
revoke execute on function public.close_expense_cycle(uuid) from public, anon;

grant execute on function public.create_expense_cycle(uuid, text, date, date) to authenticated;
grant execute on function public.close_expense_cycle(uuid) to authenticated;
