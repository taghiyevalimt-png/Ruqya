-- 30.11.2026 (bug hunt): the notices of a calendar column (a booking for him, a reminder before the session) went to
-- every account whose name matches the column and whose role is not «agent» — also an account whose role an admin
-- took away (a person who left: role empty). His phone (Android check / open line / browser) kept showing the names and
-- times of the patients booked to that column although the app itself shows him nothing any more. Now only a
-- specialist (or an admin with the column's name) gets them, the same rule as for seeing the sessions
-- (private.ruqya_my_readers); the owner counts as an admin always, as in ruqya_is_admin (no call to another helper, so
-- rolling back an older file cannot break this one). Today every such account is a specialist or the owner: nobody loses a notice.
-- Rollback: sql/rollback-2026-11-notify-role.sql.
create or replace function private.ruqya_readers_of(uid uuid)
returns setof uuid language sql stable security definer set search_path to '' as $$
  select r.id from public.readers r join public.staff s
    on s.id = uid and (s.role in ('specialist', 'admin') or uid = 'bad097d4-5edc-402b-ad59-f633252c35d9'::uuid) and lower(btrim(r.name)) = lower(btrim(s.name))
  where not coalesce(r.archived, false)
$$;
revoke all on function private.ruqya_readers_of(uuid) from public, anon, authenticated;
