-- Manual settlements
-- ---------------------------------------------------------------------------
-- Phase 7 additions. A debtor submits a payment against a settlement; only the
-- intended receiver can confirm or reject it. Balances are derived from
-- confirmed payments, so a submitted or rejected payment never changes them.
--
-- All financial writes go through these security-definer functions. The
-- authenticated role keeps read access to settlements and payments but loses
-- direct INSERT/UPDATE/DELETE privileges.
--
-- Money stays numeric(12, 2), the same representation used by expenses.

-- Current remaining position for one member in one cycle, using the same
-- ledger model as the TypeScript balance engine:
--   opening + paid - share + confirmed settlement payments sent
--           - confirmed settlement payments received
-- Only confirmed payments count. Soft-deleted expenses are excluded.
create or replace function public.cycle_member_remaining(
  p_cycle_id uuid,
  p_user_id uuid
)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((
      select sum(o.amount)
      from public.opening_balances o
      where o.cycle_id = p_cycle_id
        and o.user_id = p_user_id
    ), 0)
    + coalesce((
      select sum(e.amount)
      from public.expenses e
      where e.cycle_id = p_cycle_id
        and e.paid_by = p_user_id
        and e.deleted_at is null
    ), 0)
    - coalesce((
      select sum(s.share_amount)
      from public.expense_splits s
      join public.expenses e on e.id = s.expense_id
      where e.cycle_id = p_cycle_id
        and e.deleted_at is null
        and s.user_id = p_user_id
    ), 0)
    + coalesce((
      select sum(p.amount)
      from public.settlement_payments p
      join public.settlements st on st.id = p.settlement_id
      where st.cycle_id = p_cycle_id
        and st.from_user_id = p_user_id
        and p.status = 'confirmed'
    ), 0)
    - coalesce((
      select sum(p.amount)
      from public.settlement_payments p
      join public.settlements st on st.id = p.settlement_id
      where st.cycle_id = p_cycle_id
        and st.to_user_id = p_user_id
        and p.status = 'confirmed'
    ), 0);
$$;

-- At most one open settlement thread per payer/receiver pair in a cycle.
-- Completed or rejected threads stay in history; a later outstanding amount
-- gets a fresh thread.
create unique index if not exists settlements_one_open_pair_idx
  on public.settlements (cycle_id, from_user_id, to_user_id)
  where status = 'open';

-- Submit a payment against a suggested transfer. The payer is always
-- auth.uid(); the receiver is the member they are paying. Partial payments are
-- allowed, but the amount can never exceed the outstanding balance, the open
-- settlement's remaining suggested amount, or the amount already awaiting
-- confirmation.
create or replace function public.submit_settlement_payment(
  p_room_id uuid,
  p_cycle_id uuid,
  p_from_user_id uuid,
  p_to_user_id uuid,
  p_amount numeric,
  p_payment_date date default current_date,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_cycle public.expense_cycles;
  v_room_status public.room_status;
  v_settlement public.settlements;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_from_remaining numeric;
  v_to_remaining numeric;
  v_max numeric;
  v_confirmed numeric;
  v_pending numeric;
  v_payment_id uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_from_user_id is null
     or p_to_user_id is null
     or p_from_user_id = p_to_user_id then
    raise exception 'Choose two different members' using errcode = '22023';
  end if;

  if p_from_user_id <> v_user then
    raise exception 'Only the intended payer can submit a settlement payment'
      using errcode = '42501';
  end if;

  perform public.validate_expense_amount(p_amount);

  if p_payment_date is null then
    raise exception 'Choose a payment date' using errcode = '22023';
  end if;

  if p_payment_date > current_date then
    raise exception 'Payment date cannot be in the future'
      using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 300 then
    raise exception 'Payment note must be 300 characters or fewer'
      using errcode = '22023';
  end if;

  if not public.is_room_member(p_room_id, v_user) then
    raise exception 'Only active room members can submit settlement payments'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.room_members m
    where m.room_id = p_room_id
      and m.user_id = p_to_user_id
      and m.status = 'active'
  ) then
    raise exception 'The receiver must be an active member of this room'
      using errcode = '22023';
  end if;

  select status
  into v_room_status
  from public.rooms
  where id = p_room_id;

  if not found then
    raise exception 'Room not found' using errcode = '22023';
  end if;

  if v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  -- Lock the cycle so concurrent submissions and confirmations serialize
  -- against the same balance snapshot.
  select *
  into v_cycle
  from public.expense_cycles
  where id = p_cycle_id
    and room_id = p_room_id
  for update;

  if not found then
    raise exception 'Expense cycle does not belong to this room'
      using errcode = '22023';
  end if;

  v_from_remaining := public.cycle_member_remaining(p_cycle_id, p_from_user_id);
  v_to_remaining := public.cycle_member_remaining(p_cycle_id, p_to_user_id);

  if v_from_remaining >= 0 then
    raise exception 'You do not owe anything in this cycle'
      using errcode = '22023';
  end if;

  if v_to_remaining <= 0 then
    raise exception 'This member is not owed anything in this cycle'
      using errcode = '22023';
  end if;

  v_max := least(-v_from_remaining, v_to_remaining);

  if p_amount > v_max then
    raise exception 'Payment amount cannot exceed the outstanding balance'
      using errcode = '22023';
  end if;

  select *
  into v_settlement
  from public.settlements
  where cycle_id = p_cycle_id
    and from_user_id = p_from_user_id
    and to_user_id = p_to_user_id
    and status = 'open'
  for update;

  if found then
    select coalesce(sum(p.amount), 0)
    into v_confirmed
    from public.settlement_payments p
    where p.settlement_id = v_settlement.id
      and p.status = 'confirmed';

    select coalesce(sum(p.amount), 0)
    into v_pending
    from public.settlement_payments p
    where p.settlement_id = v_settlement.id
      and p.status = 'submitted';

    v_max := least(
      v_max,
      v_settlement.suggested_amount - v_confirmed - v_pending
    );

    if p_amount > v_max then
      if v_pending > 0 then
        raise exception 'This settlement already has payments awaiting confirmation'
          using errcode = '22023';
      else
        raise exception 'Payment amount cannot exceed the remaining settlement amount'
          using errcode = '22023';
      end if;
    end if;
  else
    if v_max <= 0 then
      raise exception 'There is nothing left to settle for this transfer'
        using errcode = '22023';
    end if;

    insert into public.settlements (
      room_id,
      cycle_id,
      from_user_id,
      to_user_id,
      suggested_amount,
      status
    )
    values (
      p_room_id,
      p_cycle_id,
      p_from_user_id,
      p_to_user_id,
      v_max,
      'open'
    )
    returning * into v_settlement;
  end if;

  insert into public.settlement_payments (
    settlement_id,
    submitted_by,
    amount,
    payment_date,
    note,
    status
  )
  values (
    v_settlement.id,
    v_user,
    p_amount,
    p_payment_date,
    v_note,
    'submitted'
  )
  returning id into v_payment_id;

  return v_payment_id;
end;
$$;

-- Confirm a submitted payment. Idempotent: a second confirmation returns the
-- same payment without applying the balance twice. The cycle row is locked
-- first so two receivers cannot confirm against the same stale snapshot.
create or replace function public.confirm_settlement_payment(p_payment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_payment public.settlement_payments;
  v_settlement public.settlements;
  v_cycle_id uuid;
  v_locked_cycle_id uuid;
  v_room_status public.room_status;
  v_from_remaining numeric;
  v_to_remaining numeric;
  v_confirmed numeric;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select s.cycle_id
  into v_cycle_id
  from public.settlement_payments p
  join public.settlements s on s.id = p.settlement_id
  where p.id = p_payment_id;

  if not found then
    raise exception 'Payment not found' using errcode = '22023';
  end if;

  select c.id
  into v_locked_cycle_id
  from public.expense_cycles c
  where c.id = v_cycle_id
  for update;

  select *
  into v_payment
  from public.settlement_payments
  where id = p_payment_id
  for update;

  if not found then
    raise exception 'Payment not found' using errcode = '22023';
  end if;

  select *
  into v_settlement
  from public.settlements
  where id = v_payment.settlement_id
  for update;

  if not found then
    raise exception 'Settlement not found' using errcode = '22023';
  end if;

  if v_settlement.to_user_id <> v_user then
    raise exception 'Only the intended receiver can confirm this payment'
      using errcode = '42501';
  end if;

  if not public.is_room_member(v_settlement.room_id, v_user) then
    raise exception 'Only active room members can confirm settlement payments'
      using errcode = '42501';
  end if;

  select status
  into v_room_status
  from public.rooms
  where id = v_settlement.room_id;

  if not found then
    raise exception 'Room not found' using errcode = '22023';
  end if;

  if v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  if v_payment.status = 'confirmed' then
    return v_payment.id;
  end if;

  if v_payment.status = 'rejected' then
    raise exception 'This payment was already rejected'
      using errcode = '22023';
  end if;

  if v_settlement.status <> 'open' then
    raise exception 'This settlement is already complete'
      using errcode = '22023';
  end if;

  v_from_remaining := public.cycle_member_remaining(
    v_settlement.cycle_id,
    v_settlement.from_user_id
  );
  v_to_remaining := public.cycle_member_remaining(
    v_settlement.cycle_id,
    v_settlement.to_user_id
  );

  if v_from_remaining >= 0 then
    raise exception 'The payer no longer owes anything in this cycle'
      using errcode = '22023';
  end if;

  if v_to_remaining <= 0 then
    raise exception 'You are no longer owed anything in this cycle'
      using errcode = '22023';
  end if;

  if v_payment.amount > least(-v_from_remaining, v_to_remaining) then
    raise exception 'This payment would overpay the outstanding balance'
      using errcode = '22023';
  end if;

  select coalesce(sum(p.amount), 0)
  into v_confirmed
  from public.settlement_payments p
  where p.settlement_id = v_settlement.id
    and p.status = 'confirmed'
    and p.id <> v_payment.id;

  if v_confirmed + v_payment.amount > v_settlement.suggested_amount then
    raise exception 'This payment exceeds the suggested settlement amount'
      using errcode = '22023';
  end if;

  update public.settlement_payments
  set
    status = 'confirmed',
    confirmed_by = v_user,
    confirmed_at = now()
  where id = v_payment.id;

  v_from_remaining := public.cycle_member_remaining(
    v_settlement.cycle_id,
    v_settlement.from_user_id
  );
  v_to_remaining := public.cycle_member_remaining(
    v_settlement.cycle_id,
    v_settlement.to_user_id
  );

  select coalesce(sum(p.amount), 0)
  into v_confirmed
  from public.settlement_payments p
  where p.settlement_id = v_settlement.id
    and p.status = 'confirmed';

  -- Close the thread when the suggested amount is covered or when no further
  -- transfer is possible in this direction.
  if v_confirmed >= v_settlement.suggested_amount
     or v_from_remaining >= 0
     or v_to_remaining <= 0 then
    update public.settlements
    set status = 'completed'
    where id = v_settlement.id;
  end if;

  return v_payment.id;
end;
$$;

-- Reject a submitted payment. The receiver's decision is recorded in
-- confirmed_by/confirmed_at, the only decision columns the schema provides.
-- Balances are unchanged because only confirmed payments are aggregated.
create or replace function public.reject_settlement_payment(p_payment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_payment public.settlement_payments;
  v_settlement public.settlements;
  v_room_status public.room_status;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select *
  into v_payment
  from public.settlement_payments
  where id = p_payment_id
  for update;

  if not found then
    raise exception 'Payment not found' using errcode = '22023';
  end if;

  select *
  into v_settlement
  from public.settlements
  where id = v_payment.settlement_id;

  if not found then
    raise exception 'Settlement not found' using errcode = '22023';
  end if;

  if v_settlement.to_user_id <> v_user then
    raise exception 'Only the intended receiver can reject this payment'
      using errcode = '42501';
  end if;

  if not public.is_room_member(v_settlement.room_id, v_user) then
    raise exception 'Only active room members can reject settlement payments'
      using errcode = '42501';
  end if;

  select status
  into v_room_status
  from public.rooms
  where id = v_settlement.room_id;

  if not found then
    raise exception 'Room not found' using errcode = '22023';
  end if;

  if v_room_status <> 'active' then
    raise exception 'This room is archived' using errcode = '22023';
  end if;

  if v_payment.status = 'rejected' then
    return v_payment.id;
  end if;

  if v_payment.status = 'confirmed' then
    raise exception 'Confirmed payments cannot be rejected'
      using errcode = '22023';
  end if;

  update public.settlement_payments
  set
    status = 'rejected',
    confirmed_by = v_user,
    confirmed_at = now()
  where id = v_payment.id;

  return v_payment.id;
end;
$$;

-- All settlement and payment writes go through the functions above.
revoke insert, update, delete on public.settlements from authenticated;
revoke insert, update, delete on public.settlement_payments from authenticated;

drop policy if exists "payments_insert_intended_payer" on public.settlement_payments;

revoke execute on function public.cycle_member_remaining(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.submit_settlement_payment(uuid, uuid, uuid, uuid, numeric, date, text)
  from public, anon;
revoke execute on function public.confirm_settlement_payment(uuid) from public, anon;
revoke execute on function public.reject_settlement_payment(uuid) from public, anon;

grant execute on function public.submit_settlement_payment(uuid, uuid, uuid, uuid, numeric, date, text)
  to authenticated;
grant execute on function public.confirm_settlement_payment(uuid) to authenticated;
grant execute on function public.reject_settlement_payment(uuid) to authenticated;
