-- Rollback of sql/2026-12-19-cancel-who.sql (the app works without the columns: it shows nothing then)
begin;
drop trigger if exists ruqya_cancel_mark on public.appts;
drop function if exists public.ruqya_cancel_mark();
alter table public.appts drop column if exists cancelled_at, drop column if exists cancelled_by;
commit;
