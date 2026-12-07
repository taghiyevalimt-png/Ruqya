-- 07.12.2026 (owner): «бот не нужен вообще, автоматические сообщения не нужны. Этот бот полностью удали, это ошибка».
-- The WhatsApp bot's tables (sql/2026-12-bot-tables.sql) are removed with their settings (prompt, tokens) and the (empty)
-- conversations. The account «Claude Agent» (staff, claude@ruqya.az) is NOT touched: it is used by computer use.
-- Rollback (tables only, empty, the bot off): sql/rollback-2026-12-drop-bot.sql.
drop table if exists public.bot_messages;
drop table if exists public.bot_conversations;
drop table if exists public.bot_settings;
