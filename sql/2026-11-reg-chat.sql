-- 28.11.2026 (owner): two new bottom buttons.
--  1) «Qeydiyyat» — every successful registration of a client in the Raqiherb marketplace is written down by the
--     employee who got it: ONLY the mobile number. All staff with a role see the list at once (realtime); the
--     statistics «Qeydiyyat Raqiherb» count them per employee (by the Baku day of created_at). One number is
--     registered only once (the last 9 digits are unique). The writer may take her own entry back within a day,
--     an admin always. Audited and throttled like the other tables.
--  2) «Mesajlar» — messages between the users (staff with a role), like Telegram: a person reads only the messages
--     he sent or got; he writes only as himself and only to another user with a role; the receiver marks them read
--     (only «read_at», only forward). At most 30 messages a minute per person. Not in the audit journal (private talk).
--     Notifications of new messages are ON by default for everybody (notify_prefs.on_msg, also without a row) and can
--     be turned off in Ayarlar → Bildirişlər: Web Push (iPhone home-screen app, computers) through ruqya_notify_due
--     (a message still unread 15 s after it was sent), the Android app through ruqya_notify_poll («news»).
-- Rollback: sql/rollback-2026-11-reg-chat.sql.

-- ---------- 1) registrations ----------
create table if not exists public.registrations (
  id         uuid primary key default gen_random_uuid(),
  phone      text not null check (length(phone) <= 40 and length(regexp_replace(phone, '\D', '', 'g')) between 9 and 15),
  pkey       text generated always as (right(regexp_replace(phone, '\D', '', 'g'), 9)) stored,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists registrations_pkey_u on public.registrations (pkey);
create index if not exists registrations_created_at on public.registrations (created_at);
create index if not exists registrations_created_by on public.registrations (created_by);
alter table public.registrations enable row level security;
drop policy if exists ruqya_no_anonymous on public.registrations;
create policy ruqya_no_anonymous on public.registrations as restrictive for all to authenticated
  using (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists ruqya_reg_select on public.registrations;
create policy ruqya_reg_select on public.registrations for select to authenticated
  using ((select private.ruqya_has_role()));
drop policy if exists ruqya_reg_insert on public.registrations;
create policy ruqya_reg_insert on public.registrations for insert to authenticated
  with check ((select private.ruqya_has_role()) and created_by = (select auth.uid()));
drop policy if exists ruqya_reg_delete on public.registrations;
create policy ruqya_reg_delete on public.registrations for delete to authenticated
  using ((select private.ruqya_is_admin())
    or ((select private.ruqya_has_role()) and created_by = (select auth.uid()) and created_at > now() - interval '1 day'));
revoke all on public.registrations from anon, authenticated;
grant select, delete on public.registrations to authenticated;
grant insert (id, phone) on public.registrations to authenticated;
drop trigger if exists ruqya_stamp on public.registrations;
create trigger ruqya_stamp before insert or update on public.registrations for each row execute function public.ruqya_stamp();
drop trigger if exists ruqya_audit on public.registrations;
create trigger ruqya_audit after insert or update or delete on public.registrations for each row execute function public.ruqya_audit();
drop trigger if exists ruqya_zthrottle on public.registrations;
create trigger ruqya_zthrottle after insert or update or delete on public.registrations for each row execute function public.ruqya_throttle();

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

-- realtime: the new tables reach every phone at once (RLS decides who gets which row)
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'registrations') then
    alter publication supabase_realtime add table public.registrations; end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages; end if;
end $$;

-- ---------- 3) notifications of messages: on by default ----------
alter table public.notify_prefs add column if not exists on_msg boolean not null default true;

-- the text of a message notice: «Nurlana: …»
create or replace function private.ruqya_msg_text(snd uuid, body text)
 returns text language sql stable security definer set search_path to ''
as $$ select coalesce(nullif(btrim((select s.name from public.staff s where s.id = snd)), ''), 'Mərkəz') || ': ' ||
            left(regexp_replace(btrim(body), '\s+', ' ', 'g'), 180) $$;
revoke all on function private.ruqya_msg_text(uuid, text) from public, anon, authenticated;

create or replace function public.ruqya_notify_get()
 returns jsonb language sql stable security definer set search_path to ''
as $$
  select jsonb_build_object(
    'remind_min', p.remind_min, 'on_new', coalesce(p.on_new, false), 'report', coalesce(p.report, false),
    'on_msg', coalesce(p.on_msg, true),
    'admin', private.ruqya_admin_id(auth.uid()),
    'linked', exists (select 1 from private.ruqya_readers_of(auth.uid())),
    'vapid', (select c.vapid_public from private.notify_cfg c where c.id = 1),
    'subs', (select count(*) from public.push_subs s where s.user_id = auth.uid()))
  from (select 1) x left join public.notify_prefs p on p.user_id = auth.uid()
$$;

create or replace function public.ruqya_notify_msg(p_on boolean, p_lang text default 'az')
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.notify_prefs as p (user_id, on_msg, lang, updated_at)
  values (auth.uid(), coalesce(p_on, true), case when p_lang = 'ru' then 'ru' else 'az' end, now())
  on conflict (user_id) do update set on_msg = excluded.on_msg, lang = excluded.lang, updated_at = now();
end $$;

create or replace function public.ruqya_notify_poll(p_token uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare dv public.notify_devices; p public.notify_prefs; has_p boolean; since timestamptz; up jsonb := '[]'; nw jsonb := '[]'; ms jsonb := '[]';
  bd date := (private.ruqya_now() at time zone 'Asia/Baku')::date; rid uuid;
begin
  select * into dv from public.notify_devices where token = p_token;
  if not found then return jsonb_build_object('gone', true); end if;
  select * into p from public.notify_prefs where user_id = dv.user_id;
  has_p := found;
  if has_p and p.remind_min is not null then
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'at', (extract(epoch from private.ruqya_appt_at(a.date, a.time)) * 1000)::bigint,
        'text', private.ruqya_notify_text('r', p.lang, a.date, a.time, a.name, p.remind_min)) order by a.date, a.time), '[]')
      into up from public.appts a
     where a.reader_id in (select private.ruqya_readers_of(dv.user_id)) and a.status <> 'cancel'
       and a.date between (now() at time zone 'Asia/Baku')::date and (now() at time zone 'Asia/Baku')::date + 2
       and private.ruqya_appt_at(a.date, a.time) > now();
  end if;
  if has_p and p.on_new then
    since := greatest(coalesce(dv.last_poll, now() - interval '20 minutes'), coalesce(p.new_since, now()), now() - interval '1 day');
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'text', private.ruqya_notify_text('n', p.lang, a.date, a.time, a.name, 0)) order by a.created_at), '[]')
      into nw from public.appts a
     where a.reader_id in (select private.ruqya_readers_of(dv.user_id)) and a.status <> 'cancel'
       and a.created_at > since and a.created_by is distinct from dv.user_id
       and a.date >= (now() at time zone 'Asia/Baku')::date;
  end if;
  if has_p and p.report and private.ruqya_admin_id(dv.user_id) and (private.ruqya_now() at time zone 'Asia/Baku')::time >= time '22:00' then
    rid := md5('report:' || bd::text)::uuid;
    insert into private.notify_sent (user_id, appt_id, kind) values (dv.user_id, rid, 'D') on conflict do nothing;
    if found then nw := nw || jsonb_build_array(jsonb_build_object('id', rid, 'text', private.ruqya_day_report(p.lang, bd))); end if;
  end if;
  -- 28.11: messages not read yet (the phone shows each id once; a little overlap with the last check is harmless)
  if not has_p or coalesce(p.on_msg, true) then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'text', private.ruqya_msg_text(m.sender, m.body)) order by m.created_at), '[]')
      into ms from (select * from public.chat_messages m0
                     where m0.recipient = dv.user_id and m0.read_at is null
                       and m0.created_at > greatest(coalesce(dv.last_poll, now() - interval '20 minutes') - interval '2 minutes', now() - interval '1 day')
                     order by m0.created_at desc limit 20) m;
    nw := nw || ms;
  end if;
  update public.notify_devices set last_poll = now() where token = p_token;
  return jsonb_build_object('remind_min', p.remind_min,
    'on_new', coalesce(p.on_new, false) or coalesce(p.report, false) or (not has_p or coalesce(p.on_msg, true)),
    'upcoming', up, 'news', nw);
end $$;

create or replace function public.ruqya_notify_due(p_secret text)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare c private.notify_cfg; msgs jsonb;
begin
  select * into c from private.notify_cfg where id = 1;
  if c.cron_secret is null or p_secret is distinct from c.cron_secret then raise exception 'denied' using errcode = '42501'; end if;
  delete from private.notify_sent where at < now() - interval '14 days';
  with prefs as (
    select p.* from public.notify_prefs p
     where (p.remind_min is not null or p.on_new or p.report) and exists (select 1 from public.push_subs s where s.user_id = p.user_id)
  ), due as (
    select p.user_id, a.id appt_id, 'n'::"char" kind, private.ruqya_notify_text('n', p.lang, a.date, a.time, a.name, 0) body
      from prefs p join public.appts a on a.reader_id in (select private.ruqya_readers_of(p.user_id))
     where p.on_new and a.status <> 'cancel' and a.created_by is distinct from p.user_id
       and a.created_at > greatest(p.new_since, now() - interval '1 hour')
       and a.date >= (now() at time zone 'Asia/Baku')::date
    union all
    select p.user_id, a.id, 'r'::"char", private.ruqya_notify_text('r', p.lang, a.date, a.time, a.name, p.remind_min)
      from prefs p join public.appts a on a.reader_id in (select private.ruqya_readers_of(p.user_id))
     where p.remind_min is not null and a.status <> 'cancel'
       and a.date between (now() at time zone 'Asia/Baku')::date and (now() at time zone 'Asia/Baku')::date + 2
       and now() >= private.ruqya_appt_at(a.date, a.time) - make_interval(mins => p.remind_min)
       and now() <  least(private.ruqya_appt_at(a.date, a.time), private.ruqya_appt_at(a.date, a.time) - make_interval(mins => p.remind_min) + interval '15 minutes')
    union all
    select p.user_id, md5('report:' || ((private.ruqya_now() at time zone 'Asia/Baku')::date)::text)::uuid, 'd'::"char",
           private.ruqya_day_report(p.lang, (private.ruqya_now() at time zone 'Asia/Baku')::date)
      from prefs p
     where p.report and private.ruqya_admin_id(p.user_id)
       and (private.ruqya_now() at time zone 'Asia/Baku')::time >= time '22:00' and (private.ruqya_now() at time zone 'Asia/Baku')::time < time '22:30'
    union all
    -- 28.11: a message still unread 15 seconds after it was sent (read at once in an open chat: no notice)
    select m.recipient, m.id, 'm'::"char", private.ruqya_msg_text(m.sender, m.body)
      from public.chat_messages m left join public.notify_prefs p on p.user_id = m.recipient
     where coalesce(p.on_msg, true) and m.read_at is null
       and m.created_at < now() - interval '15 seconds' and m.created_at > now() - interval '30 minutes'
       and exists (select 1 from public.push_subs s where s.user_id = m.recipient)
  ), claimed as (
    insert into private.notify_sent (user_id, appt_id, kind) select user_id, appt_id, kind from due
    on conflict do nothing returning user_id, appt_id, kind
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', 'Mərkəz', 'body', d.body, 'tag', d.kind::text || ':' || d.appt_id::text)), '[]')
    into msgs
    from claimed k join due d on d.user_id = k.user_id and d.appt_id = k.appt_id and d.kind = k.kind
    join public.push_subs s on s.user_id = k.user_id;
  return jsonb_build_object('vapid', jsonb_build_object('public', c.vapid_public, 'private', c.vapid_private, 'subject', c.vapid_subject), 'msgs', msgs);
end $$;

revoke all on function public.ruqya_notify_msg(boolean, text) from public, anon, authenticated;
grant execute on function public.ruqya_notify_msg(boolean, text) to authenticated;
revoke all on function public.ruqya_notify_get(), public.ruqya_notify_poll(uuid), public.ruqya_notify_due(text) from public, anon, authenticated;
grant execute on function public.ruqya_notify_get() to authenticated;
grant execute on function public.ruqya_notify_poll(uuid) to anon, authenticated;
grant execute on function public.ruqya_notify_due(text) to service_role;
