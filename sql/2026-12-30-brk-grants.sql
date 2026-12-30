-- 30.12.2026 (owner: «Admin hansısa mütəxəssisinin fasilələrini dəyişmək üçün icazəni müəyyən şəxslərə versin»).
-- Who may add, change and delete the breaks (and days off) of a specialist: app_settings, row «brk_grants»:
--   {"r": {"<reader id>": ["<staff id>", …]}}.
-- A specialist without a key — as before: admins, every sales agent, the specialist himself. With a key — admins, the specialist himself and
-- only the people listed (agents or other specialists). A break for everybody (no reader) — admins, and an agent who may change every
-- specialist of the calendar. Reading is as before. Changes no rows. Safe to run again.
-- Rollback: sql/rollback-2026-12-30-brk-grants.sql. Check: tests/t/99-1230-brk-grants-db.js
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants', 'work', 'svc_ban', 'brk_grants'));

create or replace function private.ruqya_brk_readers() returns setof uuid
language sql stable security definer set search_path = '' as $function$
  select r.id from public.readers r
    left join public.app_settings s on s.id = 'brk_grants'
   where private.ruqya_is_admin()
      or r.id in (select private.ruqya_my_readers())
      or case when jsonb_typeof(s.value -> 'r' -> r.id::text) = 'array'
              then private.ruqya_has_role() and (s.value -> 'r' -> r.id::text) ? auth.uid()::text
              else private.ruqya_can_breaks() end
$function$;

create or replace function private.ruqya_brk_all() returns boolean
language sql stable security definer set search_path = '' as $function$
  select private.ruqya_is_admin() or (private.ruqya_can_breaks() and not exists (
    select 1 from public.readers r where not coalesce(r.archived, false) and r.id not in (select private.ruqya_brk_readers())))
$function$;
revoke all on function private.ruqya_brk_readers() from public, anon;
revoke all on function private.ruqya_brk_all() from public, anon;
grant execute on function private.ruqya_brk_readers() to authenticated, service_role;
grant execute on function private.ruqya_brk_all() to authenticated, service_role;

alter policy ruqya_breaks_insert on public.breaks
  with check ((reader_id is not null and reader_id in (select private.ruqya_brk_readers())) or (reader_id is null and (select private.ruqya_brk_all())));
alter policy ruqya_breaks_update on public.breaks
  using ((reader_id is not null and reader_id in (select private.ruqya_brk_readers())) or (reader_id is null and (select private.ruqya_brk_all())))
  with check ((reader_id is not null and reader_id in (select private.ruqya_brk_readers())) or (reader_id is null and (select private.ruqya_brk_all())));
alter policy ruqya_breaks_delete on public.breaks
  using ((reader_id is not null and reader_id in (select private.ruqya_brk_readers())) or (reader_id is null and (select private.ruqya_brk_all())));
