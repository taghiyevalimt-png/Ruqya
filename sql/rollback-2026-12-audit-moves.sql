-- Rollback of sql/2026-12-audit-moves.sql: the journal without the «moved» mark (the lines themselves stay).
drop index if exists public.audit_log_moved;
alter table public.audit_log drop column if exists moved;
select 'OK' as result;
