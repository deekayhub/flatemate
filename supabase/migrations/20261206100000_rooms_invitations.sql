-- Rooms, invitations and membership safeguards
-- ---------------------------------------------------------------------------
-- Phase 3 additions. Keeps invitation tokens hashed at rest while allowing the
-- public /invite/[token] page to show a safe, non-identifying room preview.

-- Active members must be able to see the profile of members who have since
-- been deactivated, otherwise the member list loses their name and history.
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
  );
$$;

-- Public invitation preview.
--
-- The token is unguessable and is hashed before lookup. Only room-facing
-- display data is returned: no room id, invitation id, token hash or member
-- identities beyond the owner's display name.
create or replace function public.get_invitation_preview(p_token text)
returns table (
  room_name text,
  room_description text,
  owner_name text,
  member_count integer,
  max_members integer,
  expires_at timestamptz,
  status public.invitation_status,
  accepting boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if p_token is null or char_length(p_token) < 20 then
    return;
  end if;

  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');

  return query
  select
    r.name,
    r.description,
    coalesce(nullif(trim(p.full_name), ''), 'Room owner') as owner_name,
    stats.member_count,
    r.max_members,
    i.expires_at,
    (
      case
        when i.status = 'active' and i.expires_at <= now()
          then 'expired'::public.invitation_status
        else i.status
      end
    ) as status,
    (
      i.status = 'active'
      and i.expires_at > now()
      and r.status = 'active'
      and stats.member_count < r.max_members
      and (i.max_uses is null or i.use_count < i.max_uses)
    ) as accepting
  from public.room_invitations i
  join public.rooms r on r.id = i.room_id
  join public.profiles p on p.id = r.owner_id
  cross join lateral (
    select count(*)::integer as member_count
    from public.room_members m
    where m.room_id = r.id
      and m.status = 'active'
  ) stats
  where i.token_hash = v_hash
  limit 1;
end;
$$;

-- Anonymous visitors need to resolve the preview function.
grant usage on schema public to anon;

revoke all on function public.get_invitation_preview(text) from public;
grant execute on function public.get_invitation_preview(text) to anon, authenticated;
