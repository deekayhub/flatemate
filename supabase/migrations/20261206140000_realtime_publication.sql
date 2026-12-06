-- Phase 8: publish room data over Supabase Realtime.
--
-- The dashboard only uses these events as a signal to re-read authoritative
-- data, but every table that can change a dashboard figure is included so a
-- flatmate's expense, cycle, member or settlement change refreshes the page.
--
-- Hosted Supabase projects create the `supabase_realtime` publication; the
-- local PGlite test harness does not, so the block is a no-op there instead of
-- failing the whole migration suite.
do $$
declare
  relation text;
begin
  if not exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    return;
  end if;

  foreach relation in array array[
    'rooms',
    'room_members',
    'expense_cycles',
    'expenses',
    'expense_splits',
    'opening_balances',
    'settlements',
    'settlement_payments'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = relation
    ) then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        relation
      );
    end if;
  end loop;
end
$$;
