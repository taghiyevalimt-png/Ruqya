-- Undo of sql/2026-12-18-escalation.sql: id of appts / breaks / stat_edits changeable again, appts.share unbounded.
drop trigger if exists ruqya_a_keep_id on public.appts;
drop trigger if exists ruqya_a_keep_id on public.breaks;
drop trigger if exists ruqya_a_keep_id on public.stat_edits;
drop function if exists public.ruqya_keep_id();
alter table public.appts drop constraint if exists ruqya_appts_share;
