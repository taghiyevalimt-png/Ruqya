-- Rollback of sql/2026-12-29-svc-ban.sql: every service can be written for every specialist again.
drop trigger if exists ruqya_svc_ban on public.appts;
drop function if exists private.ruqya_svc_ban();
delete from public.app_settings where id = 'svc_ban';
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants', 'work'));
