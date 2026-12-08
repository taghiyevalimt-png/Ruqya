-- 08.12.2026 (owner, queue item 2): «İş qrafiki» — the working days and hours of each specialist, set once by an admin.
-- Kept in app_settings, row «work»: {"r": {"<reader id>": {"1": ["10:00","20:00"], …}}} (1 = Monday … 7 = Sunday; a missing
-- day = a day off; a specialist without an entry has no schedule). Admins write it, everyone with a role reads it — the
-- existing policies of app_settings; only the list of allowed rows grows. Nothing else changes.
-- Rollback: sql/rollback-2026-12-work.sql.
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants', 'work'));
