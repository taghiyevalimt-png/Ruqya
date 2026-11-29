-- Rollback of sql/2026-11-reg-hide.sql: the row «reg_hide» is removed (everybody is shown again) and only «presets» is allowed.
delete from public.app_settings where id = 'reg_hide';
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id = 'presets');
