-- Rollback of sql/2026-11-notify-role.sql: every account but an agent's with the column's name gets its notices.
create or replace function private.ruqya_readers_of(uid uuid)
returns setof uuid language sql stable security definer set search_path to '' as $$
  select r.id from public.readers r join public.staff s
    on s.id = uid and coalesce(s.role, '') <> 'agent' and lower(btrim(r.name)) = lower(btrim(s.name))
  where not coalesce(r.archived, false)
$$;
revoke all on function private.ruqya_readers_of(uuid) from public, anon, authenticated;
