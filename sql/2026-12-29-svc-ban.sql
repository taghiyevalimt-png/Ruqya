-- 29.12.2026 (owner: «чтобы Рухане, Агшину и Гюнель не могли выбрать услугу рукья … система сама должна запрещать»).
-- Services a specialist does not do: app_settings, row «svc_ban»: {"b": {"<reader id>": ["Ruqya"]}}. The app does not offer them; this
-- trigger refuses them for every user of the app (admins and old app versions too): a new booking or reserve, another service, another
-- specialist. An old booking with such a service can still be moved, cancelled, corrected. Changes no rows; the bookings already written
-- are changed by sql/2026-12-29-svc-ban-data.sql. Safe to run again. Rollback: sql/rollback-2026-12-29-svc-ban.sql.
-- Check: tests/t/99-1229w-svc-ban-db.js
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants', 'work', 'svc_ban'));

create or replace function private.ruqya_svc_ban() returns trigger
language plpgsql set search_path = '' as $function$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'UPDATE' and new.service is not distinct from old.service and new.reader_id is not distinct from old.reader_id then return new; end if;
  if exists (select 1 from public.app_settings s where s.id = 'svc_ban'
               and s.value -> 'b' -> new.reader_id::text ? new.service) then
    raise exception 'Qayda: xidmet mutexessis' using errcode = '23514'; end if;
  return new;
end $function$;
revoke all on function private.ruqya_svc_ban() from public, anon, authenticated;

drop trigger if exists ruqya_svc_ban on public.appts;
create trigger ruqya_svc_ban before insert or update on public.appts for each row execute function private.ruqya_svc_ban();
