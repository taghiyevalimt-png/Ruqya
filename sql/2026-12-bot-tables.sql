-- 05.12.2026: tables of the WhatsApp bot (Edge Function «bot», supabase/functions/bot/). Applied on the live database on
-- 05.12 by the connector (migration «bot_tables») without a file here; 07.12 (deep check) the file is added as it was
-- applied, made safe to run again (if not exists / drop policy if exists). Admins only: bot_settings holds tokens.
-- The bot is off until an admin sets bot_settings «enabled» = 'true' (it also needs the secrets ANTHROPIC_API_KEY,
-- WA_TOKEN, WA_APP_SECRET of the Edge Function). Rollback: sql/rollback-2026-12-bot-tables.sql.
create table if not exists public.bot_settings (
  id text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.bot_conversations (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('wa','tt','test')),
  external_id text not null,
  name text,
  paused boolean not null default false,
  needs_human boolean not null default false,
  human_note text,
  last_in_at timestamptz,
  last_out_at timestamptz,
  created_at timestamptz not null default now(),
  unique (channel, external_id)
);
create table if not exists public.bot_messages (
  id bigint generated always as identity primary key,
  conv_id uuid not null references public.bot_conversations(id) on delete cascade,
  dir text not null check (dir in ('in','out','note')),
  text text not null default '',
  ext_id text unique,
  meta jsonb,
  at timestamptz not null default now()
);
create index if not exists bot_messages_conv_at on public.bot_messages(conv_id, at);
alter table public.bot_settings enable row level security;
alter table public.bot_conversations enable row level security;
alter table public.bot_messages enable row level security;
drop policy if exists bot_settings_admin on public.bot_settings;
create policy bot_settings_admin on public.bot_settings for all to authenticated
  using ((select private.ruqya_is_admin())) with check ((select private.ruqya_is_admin()));
drop policy if exists bot_conv_admin on public.bot_conversations;
create policy bot_conv_admin on public.bot_conversations for all to authenticated
  using ((select private.ruqya_is_admin())) with check ((select private.ruqya_is_admin()));
drop policy if exists bot_msg_admin on public.bot_messages;
create policy bot_msg_admin on public.bot_messages for select to authenticated
  using ((select private.ruqya_is_admin()));
insert into public.bot_settings(id, value) values
 ('enabled','false'),
 ('hours','{"start":"09:00","last_start":"19:30","step":30}')
on conflict (id) do nothing;
