-- 28.11.2026 (owner): «уведомления должны приходить даже когда приложение полностью закрыто … сразу … всем устройствам,
-- где открыт аккаунт» and «тихие уведомления» between off and on.
--  1) Quiet: notify_prefs.quiet_msg / quiet_new / quiet_rep — the notice comes without sound and vibration.
--     public.ruqya_notify_quiet(kind, quiet) sets one; ruqya_notify_get returns them.
--  2) At once: a new message (and a new booking for a specialist who asked for it) wakes the delivery right after the
--     row is written, not on the next minute:
--       • the Android app — a broadcast on the device's own Realtime channel «ntf:<device token>» (realtime.send),
--         which the app's background service listens to (the 15-minute check stays as a safety net);
--       • browsers / the iPhone home-screen app — the «notify» function is called at once (pg_net), Web Push to every
--         subscribed browser of the person. No 15-second wait any more.
--     Every device of the person gets it: each Android token has its own channel, each browser its own subscription.
--  3) The minute job no longer skips people who only have message notices (the default for everybody).
-- Rollback: sql/rollback-2026-11-instant-notify.sql.

alter table public.notify_prefs add column if not exists quiet_msg boolean not null default false;
alter table public.notify_prefs add column if not exists quiet_new boolean not null default false;
alter table public.notify_prefs add column if not exists quiet_rep boolean not null default false;

create or replace function public.ruqya_notify_quiet(p_kind text, p_quiet boolean)
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_kind not in ('msg', 'new', 'rep') then raise exception 'kind' using errcode = '22023'; end if;
  insert into public.notify_prefs as p (user_id, updated_at) values (auth.uid(), now()) on conflict (user_id) do nothing;
  update public.notify_prefs set
    quiet_msg = case when p_kind = 'msg' then coalesce(p_quiet, false) else quiet_msg end,
    quiet_new = case when p_kind = 'new' then coalesce(p_quiet, false) else quiet_new end,
    quiet_rep = case when p_kind = 'rep' then coalesce(p_quiet, false) else quiet_rep end,
    updated_at = now()
  where user_id = auth.uid();
end $$;
revoke all on function public.ruqya_notify_quiet(text, boolean) from public, anon;
grant execute on function public.ruqya_notify_quiet(text, boolean) to authenticated;

create or replace function public.ruqya_notify_get()
 returns jsonb language sql stable security definer set search_path to ''
as $$
  select jsonb_build_object(
    'remind_min', p.remind_min, 'on_new', coalesce(p.on_new, false), 'report', coalesce(p.report, false),
    'on_msg', coalesce(p.on_msg, true),
    'quiet_msg', coalesce(p.quiet_msg, false), 'quiet_new', coalesce(p.quiet_new, false), 'quiet_rep', coalesce(p.quiet_rep, false),
    'admin', private.ruqya_admin_id(auth.uid()),
    'linked', exists (select 1 from private.ruqya_readers_of(auth.uid())),
    'vapid', (select c.vapid_public from private.notify_cfg c where c.id = 1),
    'subs', (select count(*) from public.push_subs s where s.user_id = auth.uid()))
  from (select 1) x left join public.notify_prefs p on p.user_id = auth.uid()
$$;

-- wakes the delivery for one person now: each Android device on its own channel, then Web Push for the browsers
create or replace function private.ruqya_notify_kick(p_user uuid, p_id uuid, p_text text, p_quiet boolean, p_kind text default 'n')
 returns void language plpgsql security definer set search_path to ''
as $$
declare d record;
begin
  for d in select token from public.notify_devices where user_id = p_user order by created_at desc limit 10 loop
    begin
      perform realtime.send(jsonb_build_object('id', p_id, 'text', p_text, 'quiet', coalesce(p_quiet, false), 'kind', p_kind), 'n', 'ntf:' || d.token::text, false);
    exception when others then null;   -- no Realtime here (a copy of the database): the 15-minute check still delivers
    end;
  end loop;
  if exists (select 1 from public.push_subs s where s.user_id = p_user) and exists (select 1 from private.notify_cfg where id = 1) then
    begin
      perform net.http_post(
        url := 'https://ldkhdeehrrajvgrtieal.supabase.co/functions/v1/notify',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-ruqya-cron', (select cron_secret from private.notify_cfg where id = 1)),
        body := '{}'::jsonb, timeout_milliseconds := 20000);
    exception when others then null;   -- no pg_net: the minute job sends it
    end;
  end if;
end $$;
revoke all on function private.ruqya_notify_kick(uuid, uuid, text, boolean, text) from public, anon, authenticated;

create or replace function private.ruqya_msg_kick()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare p public.notify_prefs;
begin
  select * into p from public.notify_prefs where user_id = new.recipient;
  if coalesce(p.on_msg, true) and new.read_at is null then
    perform private.ruqya_notify_kick(new.recipient, new.id, private.ruqya_msg_text(new.sender, new.body), coalesce(p.quiet_msg, false), 'm');
  end if;
  return null;
exception when others then return null;   -- a notice never stops a message
end $$;
revoke all on function private.ruqya_msg_kick() from public, anon, authenticated;
drop trigger if exists ruqya_zkick on public.chat_messages;
create trigger ruqya_zkick after insert on public.chat_messages for each row execute function private.ruqya_msg_kick();

create or replace function private.ruqya_appt_kick()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare p record;
begin
  if new.status = 'cancel' or new.date < (now() at time zone 'Asia/Baku')::date then return null; end if;
  for p in select * from public.notify_prefs n
            where n.on_new and n.user_id is distinct from new.created_by
              and new.reader_id in (select private.ruqya_readers_of(n.user_id)) loop
    perform private.ruqya_notify_kick(p.user_id, new.id, private.ruqya_notify_text('n', p.lang, new.date, new.time, new.name, 0), coalesce(p.quiet_new, false));
  end loop;
  return null;
exception when others then return null;   -- a notice never stops a booking
end $$;
revoke all on function private.ruqya_appt_kick() from public, anon, authenticated;
drop trigger if exists ruqya_zkick on public.appts;
create trigger ruqya_zkick after insert on public.appts for each row execute function private.ruqya_appt_kick();

-- Web Push: messages at once (no 15 s wait), the quiet flag goes with each notice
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
    select p.user_id, a.id appt_id, 'n'::"char" kind, private.ruqya_notify_text('n', p.lang, a.date, a.time, a.name, 0) body, p.quiet_new quiet
      from prefs p join public.appts a on a.reader_id in (select private.ruqya_readers_of(p.user_id))
     where p.on_new and a.status <> 'cancel' and a.created_by is distinct from p.user_id
       and a.created_at > greatest(p.new_since, now() - interval '1 hour')
       and a.date >= (now() at time zone 'Asia/Baku')::date
    union all
    select p.user_id, a.id, 'r'::"char", private.ruqya_notify_text('r', p.lang, a.date, a.time, a.name, p.remind_min), false
      from prefs p join public.appts a on a.reader_id in (select private.ruqya_readers_of(p.user_id))
     where p.remind_min is not null and a.status <> 'cancel'
       and a.date between (now() at time zone 'Asia/Baku')::date and (now() at time zone 'Asia/Baku')::date + 2
       and now() >= private.ruqya_appt_at(a.date, a.time) - make_interval(mins => p.remind_min)
       and now() <  least(private.ruqya_appt_at(a.date, a.time), private.ruqya_appt_at(a.date, a.time) - make_interval(mins => p.remind_min) + interval '15 minutes')
    union all
    select p.user_id, md5('report:' || ((private.ruqya_now() at time zone 'Asia/Baku')::date)::text)::uuid, 'd'::"char",
           private.ruqya_day_report(p.lang, (private.ruqya_now() at time zone 'Asia/Baku')::date), p.quiet_rep
      from prefs p
     where p.report and private.ruqya_admin_id(p.user_id)
       and (private.ruqya_now() at time zone 'Asia/Baku')::time >= time '22:00' and (private.ruqya_now() at time zone 'Asia/Baku')::time < time '22:30'
    union all
    select m.recipient, m.id, 'm'::"char", private.ruqya_msg_text(m.sender, m.body), coalesce(p.quiet_msg, false)
      from public.chat_messages m left join public.notify_prefs p on p.user_id = m.recipient
     where coalesce(p.on_msg, true) and m.read_at is null
       and m.created_at > now() - interval '30 minutes'
       and exists (select 1 from public.push_subs s where s.user_id = m.recipient)
  ), claimed as (
    insert into private.notify_sent (user_id, appt_id, kind) select user_id, appt_id, kind from due
    on conflict do nothing returning user_id, appt_id, kind
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', 'Mərkəz', 'body', d.body, 'tag', d.kind::text || ':' || d.appt_id::text, 'silent', coalesce(d.quiet, false))), '[]')
    into msgs
    from claimed k join due d on d.user_id = k.user_id and d.appt_id = k.appt_id and d.kind = k.kind
    join public.push_subs s on s.user_id = k.user_id;
  return jsonb_build_object('vapid', jsonb_build_object('public', c.vapid_public, 'private', c.vapid_private, 'subject', c.vapid_subject), 'msgs', msgs);
end $$;

-- the Android check: each «news» item says whether it is quiet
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
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'text', private.ruqya_notify_text('n', p.lang, a.date, a.time, a.name, 0), 'quiet', p.quiet_new) order by a.created_at), '[]')
      into nw from public.appts a
     where a.reader_id in (select private.ruqya_readers_of(dv.user_id)) and a.status <> 'cancel'
       and a.created_at > since and a.created_by is distinct from dv.user_id
       and a.date >= (now() at time zone 'Asia/Baku')::date;
  end if;
  if has_p and p.report and private.ruqya_admin_id(dv.user_id) and (private.ruqya_now() at time zone 'Asia/Baku')::time >= time '22:00' then
    rid := md5('report:' || bd::text)::uuid;
    insert into private.notify_sent (user_id, appt_id, kind) values (dv.user_id, rid, 'D') on conflict do nothing;
    if found then nw := nw || jsonb_build_array(jsonb_build_object('id', rid, 'text', private.ruqya_day_report(p.lang, bd), 'quiet', p.quiet_rep)); end if;
  end if;
  if not has_p or coalesce(p.on_msg, true) then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'text', private.ruqya_msg_text(m.sender, m.body), 'quiet', coalesce(p.quiet_msg, false), 'kind', 'm') order by m.created_at), '[]')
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

-- the minute job: also for people who only have message notices (everybody by default)
do $$ declare jid bigint; begin
  if to_regclass('cron.job') is not null then execute 'select jobid from cron.job where jobname = ''ruqya-notify''' into jid; end if;
  if jid is not null then
    execute 'select cron.alter_job($1, command := $2)' using jid, $c$
  select net.http_post(
    url := 'https://ldkhdeehrrajvgrtieal.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ruqya-cron', (select cron_secret from private.notify_cfg where id = 1)),
    body := '{}'::jsonb, timeout_milliseconds := 20000)
  where exists (select 1 from public.push_subs s)
    and exists (select 1 from private.notify_cfg where id = 1)
$c$;
  end if;
end $$;
