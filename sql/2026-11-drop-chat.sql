-- 29.11.2026 (owner): «полностью удали всё что связано с новой функцией «сообщения». Чат в приложении не нужно теперь».
-- Removes «Mesajlar» from the database: the table chat_messages (with its messages, policies, trigger and realtime
-- entry), its helper functions, the setting «notices of new messages» (notify_prefs.on_msg) and its function.
-- Apply AFTER sql/2026-11-instant-notify.sql (whose functions no longer read the chat).
-- Rollback: sql/rollback-2026-11-drop-chat.sql (the empty table and the functions again; deleted messages do not return).

do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime drop table public.chat_messages; end if;
end $$;
drop trigger if exists ruqya_zkick on public.chat_messages;
drop function if exists private.ruqya_msg_kick();
drop table if exists public.chat_messages;
drop function if exists public.ruqya_chat_guard();
drop function if exists private.ruqya_chat_user(uuid);
drop function if exists private.ruqya_msg_text(uuid, text);
drop function if exists public.ruqya_notify_msg(boolean, text);
alter table public.notify_prefs drop column if exists on_msg;
alter table public.notify_prefs drop column if exists quiet_msg;
-- what was sent about messages (kind 'm') is no longer needed
delete from private.notify_sent where kind = 'm';
