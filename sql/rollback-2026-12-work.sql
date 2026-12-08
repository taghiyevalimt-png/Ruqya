-- Rollback of sql/2026-12-work.sql: the row «work» (the schedules) is removed and no longer allowed.
delete from public.app_settings where id = 'work';
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants'));
