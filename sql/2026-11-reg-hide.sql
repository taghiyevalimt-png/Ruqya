-- 29.11.2026 (owner): «Qeydiyyat statistikasında bütün satış agentləri görsənməli deyil … ayrıca olsun».
-- Who is left out of the Qeydiyyat statistic is kept in app_settings, row «reg_hide» ({"ids":[staff ids]}), beside the
-- row «presets». The table only allowed the row «presets» (check app_settings_id_check), so every save was refused
-- (HTTP 400). Now it allows exactly these two rows. Rights stay as they are: admins write, everyone with a role reads.
-- Rollback: sql/rollback-2026-11-reg-hide.sql.
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide'));
