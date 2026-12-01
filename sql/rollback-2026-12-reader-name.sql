-- Rollback of sql/2026-12-reader-name.sql: the column's name is stored as typed (trimmed by the app only).
drop trigger if exists ruqya_reader_name on public.readers;
drop function if exists public.ruqya_reader_name();
