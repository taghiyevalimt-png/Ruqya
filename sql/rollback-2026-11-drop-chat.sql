-- Rollback of 2026-11-drop-chat.sql: the chat table (empty — the deleted messages do not return), its rules, helpers,
-- the realtime entry and the setting notify_prefs.on_msg again (as in sql/2026-11-reg-chat.sql). Then, if wanted,
-- sql/rollback-2026-11-instant-notify.sql.
begin;
-- ---------- 2) messages ----------
create table if not exists public.chat_messages (
  id         uuid primary key default gen_random_uuid(),
  sender     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient  uuid not null references auth.users (id) on delete cascade,
  body       text not null check (length(body) <= 4000 and length(btrim(body)) > 0),
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  check (sender <> recipient)
);
create index if not exists chat_messages_sender on public.chat_messages (sender, created_at);
create index if not exists chat_messages_recipient on public.chat_messages (recipient, created_at);
create index if not exists chat_messages_unread on public.chat_messages (recipient) where read_at is null;
alter table public.chat_messages enable row level security;

-- a user who may chat: a staff row with a role (or the main admin)
create or replace function private.ruqya_chat_user(uid uuid)
 returns boolean language sql stable security definer set search_path to ''
as $$ select coalesce(private.ruqya_admin_id(uid) or exists (select 1 from public.staff s where s.id = uid and s.role is not null), false) $$;
revoke all on function private.ruqya_chat_user(uuid) from public, anon;
grant execute on function private.ruqya_chat_user(uuid) to authenticated;

drop policy if exists ruqya_no_anonymous on public.chat_messages;
create policy ruqya_no_anonymous on public.chat_messages as restrictive for all to authenticated
  using (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists ruqya_chat_select on public.chat_messages;
create policy ruqya_chat_select on public.chat_messages for select to authenticated
  using ((select private.ruqya_has_role()) and (sender = (select auth.uid()) or recipient = (select auth.uid())));
drop policy if exists ruqya_chat_insert on public.chat_messages;
create policy ruqya_chat_insert on public.chat_messages for insert to authenticated
  with check ((select private.ruqya_has_role()) and sender = (select auth.uid()) and private.ruqya_chat_user(recipient));
drop policy if exists ruqya_chat_read on public.chat_messages;
create policy ruqya_chat_read on public.chat_messages for update to authenticated
  using ((select private.ruqya_has_role()) and recipient = (select auth.uid()))
  with check (recipient = (select auth.uid()));
revoke all on public.chat_messages from anon, authenticated;
grant select on public.chat_messages to authenticated;
grant insert (id, recipient, body) on public.chat_messages to authenticated;
grant update (read_at) on public.chat_messages to authenticated;

-- the server sets who, when; «read» only once and only forward; 30 messages a minute at most
create or replace function public.ruqya_chat_guard()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.sender := auth.uid();
      if (select count(*) from public.chat_messages m where m.sender = auth.uid() and m.created_at > now() - interval '1 minute') >= 30 then
        raise exception 'Cox tez-tez mesaj' using errcode = '54000';
      end if;
    end if;
    new.created_at := now(); new.read_at := null;
    return new;
  end if;
  new.id := old.id; new.sender := old.sender; new.recipient := old.recipient; new.body := old.body; new.created_at := old.created_at;
  new.read_at := case when old.read_at is not null then old.read_at when new.read_at is not null then now() else null end;
  return new;
end $$;
revoke all on function public.ruqya_chat_guard() from public, anon, authenticated;
drop trigger if exists ruqya_chat_guard on public.chat_messages;
create trigger ruqya_chat_guard before insert or update on public.chat_messages for each row execute function public.ruqya_chat_guard();

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages; end if;
end $$;
alter table public.notify_prefs add column if not exists on_msg boolean not null default true;
-- the text of a message notice: «Nurlana: …»
create or replace function private.ruqya_msg_text(snd uuid, body text)
 returns text language sql stable security definer set search_path to ''
as $$ select coalesce(nullif(btrim((select s.name from public.staff s where s.id = snd)), ''), 'Mərkəz') || ': ' ||
            left(regexp_replace(btrim(body), '\s+', ' ', 'g'), 180) $$;
revoke all on function private.ruqya_msg_text(uuid, text) from public, anon, authenticated;

create or replace function public.ruqya_notify_msg(p_on boolean, p_lang text default 'az')
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.notify_prefs as p (user_id, on_msg, lang, updated_at)
  values (auth.uid(), coalesce(p_on, true), case when p_lang = 'ru' then 'ru' else 'az' end, now())
  on conflict (user_id) do update set on_msg = excluded.on_msg, lang = excluded.lang, updated_at = now();
end $$;
revoke all on function public.ruqya_notify_msg(boolean, text) from public, anon, authenticated;
grant execute on function public.ruqya_notify_msg(boolean, text) to authenticated;
commit;
