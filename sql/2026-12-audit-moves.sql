-- Mərkəz, 2026-12-06 (owner: «самое главное … увидеть с какой даты на какую дату поменяли … отдельный блок», to show staff
-- that a session in the statistics is an old booking moved to another day, not a new patient).
-- The journal marks every change of a booking's day (moved = the day before and after differ), so the app's block
-- «Tarix dəyişiklikləri» asks the server for exactly those lines (also older than the last pages). A stored generated
-- column: it is filled for the lines already kept and for every new one; nothing else is changed. Safe to run more than once.
-- To undo: rollback-2026-12-audit-moves.sql.
alter table public.audit_log add column if not exists moved boolean
  generated always as (tbl = 'appts' and op = 'UPDATE' and (old ->> 'date') is distinct from (new ->> 'date')) stored;
create index if not exists audit_log_moved on public.audit_log (id) where moved;
select 'OK' as result;
