-- Rollback of sql/2026-12-bot-tables.sql: the bot's tables are removed with their conversations and settings.
-- Turn the bot off first (bot_settings «enabled» = 'false') and keep a copy of bot_settings if its prompt is wanted again.
drop table if exists public.bot_messages;
drop table if exists public.bot_conversations;
drop table if exists public.bot_settings;
