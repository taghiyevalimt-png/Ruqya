-- Rollback of sql/2026-12-drop-notify.sql: the notification tables, functions, trigger and every-minute job as they were
-- on 08.12.2026 (generated from the copy database, whose definitions equal the live ones but for comments).
-- NOT restored: the push keys and the cron secret (private.notify_cfg — make new ones, see sql/2026-11-notify.sql),
-- the people's settings, browser subscriptions and Android device tokens (everybody turns notices on again).

create table public.notify_prefs (
  user_id uuid not null,
  remind_min integer,
  on_new boolean not null default false,
  new_since timestamp with time zone,
  lang text not null default 'az'::text,
  updated_at timestamp with time zone not null default now(),
  report boolean not null default false,
  quiet_new boolean not null default false,
  quiet_rep boolean not null default false,
  constraint notify_prefs_pkey PRIMARY KEY (user_id),
  constraint notify_prefs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  constraint notify_prefs_lang_check CHECK ((lang = ANY (ARRAY['az'::text, 'ru'::text]))),
  constraint notify_prefs_remind_min_check CHECK (((remind_min IS NULL) OR ((remind_min >= 5) AND (remind_min <= 1440))))
);
alter table public.notify_prefs enable row level security;
create policy notify_prefs_own on public.notify_prefs as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
revoke all on public.notify_prefs from public, anon, authenticated;
grant SELECT on public.notify_prefs to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notify_prefs to service_role;

create table public.push_subs (
  endpoint text not null,
  user_id uuid not null,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamp with time zone not null default now(),
  constraint push_subs_pkey PRIMARY KEY (endpoint),
  constraint push_subs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  constraint push_subs_auth_check CHECK (((length(auth) >= 16) AND (length(auth) <= 40))),
  constraint push_subs_endpoint_check CHECK (((endpoint ~~ 'https://%'::text) AND (length(endpoint) < 1000))),
  constraint push_subs_p256dh_check CHECK (((length(p256dh) >= 60) AND (length(p256dh) <= 120)))
);
CREATE INDEX push_subs_user ON public.push_subs USING btree (user_id);
alter table public.push_subs enable row level security;
create policy push_subs_own on public.push_subs as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
revoke all on public.push_subs from public, anon, authenticated;
grant SELECT on public.push_subs to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.push_subs to service_role;

create table public.notify_devices (
  token uuid not null default gen_random_uuid(),
  user_id uuid not null,
  created_at timestamp with time zone not null default now(),
  last_poll timestamp with time zone,
  constraint notify_devices_pkey PRIMARY KEY (token),
  constraint notify_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE INDEX notify_devices_user ON public.notify_devices USING btree (user_id);
alter table public.notify_devices enable row level security;
create policy notify_devices_own on public.notify_devices as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
revoke all on public.notify_devices from public, anon, authenticated;
grant SELECT on public.notify_devices to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notify_devices to service_role;

create table private.notify_sent (
  user_id uuid not null,
  appt_id uuid not null,
  kind "char" not null,
  at timestamp with time zone not null default now(),
  constraint notify_sent_pkey PRIMARY KEY (user_id, appt_id, kind)
);
revoke all on private.notify_sent from public, anon, authenticated;

create table private.notify_cfg (
  id integer not null default 1,
  cron_secret text not null,
  vapid_public text not null,
  vapid_private text not null,
  vapid_subject text not null default 'https://taghiyevalimt-png.github.io/Ruqya/'::text,
  constraint notify_cfg_pkey PRIMARY KEY (id),
  constraint notify_cfg_id_check CHECK ((id = 1))
);
revoke all on private.notify_cfg from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.ruqya_day_report(lang text, d date)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w int; n int; x int;
begin
  select count(*) into w from public.appts a
   where (a.created_at at time zone 'Asia/Baku')::date = d and a.date >= d
     and not exists (select 1 from public.staff s where s.id = a.created_by and (s.role = 'specialist' or s.hide_stats));
  select count(*) filter (where a.status not in ('cancel','noshow') or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3)),
         count(*) filter (where a.status = 'noshow' or (a.status = 'cancel' and coalesce(a.follow, 0) < 3))
    into n, x from public.appts a where a.date = d
     and not exists (select 1 from public.staff s where s.id = a.created_by and s.hide_stats);
  if lang = 'ru' then
    return 'Отчёт за ' || extract(day from d)::int || ' ' || (array['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'])[extract(month from d)::int]
      || ': записано ' || w || ', сеансов ' || n || ', отмен ' || x;
  end if;
  return extract(day from d)::int || ' ' || (array['yanvar','fevral','mart','aprel','may','iyun','iyul','avqust','sentyabr','oktyabr','noyabr','dekabr'])[extract(month from d)::int]
    || ' hesabatı: yazıldı ' || w || ', seans ' || n || ', ləğv ' || x;
end $function$;
revoke all on function private.ruqya_day_report(text,date) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.ruqya_notify_text(kind "char", lang text, d date, t text, nm text, mins integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when kind = 'n' and lang = 'ru' then 'Вам записали сеанс: ' || extract(day from d)::int || ' ' ||
      (array['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'])[extract(month from d)::int]
      || ', ' || left(t, 5) || ' — ' || coalesce(nm, '')
    when kind = 'n' then 'Sizə seans yazıldı: ' || extract(day from d)::int || ' ' ||
      (array['yanvar','fevral','mart','aprel','may','iyun','iyul','avqust','sentyabr','oktyabr','noyabr','dekabr'])[extract(month from d)::int]
      || ', ' || left(t, 5) || ' — ' || coalesce(nm, '')
    when lang = 'ru' then 'Через ' || case when mins >= 60 and mins % 60 = 0 then (mins / 60) || ' ч' else mins || ' мин' end
      || ' сеанс: ' || left(t, 5) || ' — ' || coalesce(nm, '')
    else case when mins >= 60 and mins % 60 = 0 then (mins / 60) || ' saat' else mins || ' dəqiqə' end
      || ' sonra seans: ' || left(t, 5) || ' — ' || coalesce(nm, '')
  end
$function$;
revoke all on function private.ruqya_notify_text("char",text,date,text,text,integer) from public, anon, authenticated;
grant execute on function private.ruqya_notify_text("char",text,date,text,text,integer) to public;

CREATE OR REPLACE FUNCTION private.ruqya_notify_kick(p_user uuid, p_id uuid, p_text text, p_quiet boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d record;
begin
  for d in select token from public.notify_devices where user_id = p_user order by created_at desc limit 10 loop
    begin
      perform realtime.send(jsonb_build_object('id', p_id, 'text', p_text, 'quiet', coalesce(p_quiet, false)), 'n', 'ntf:' || d.token::text, false);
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
end $function$;
revoke all on function private.ruqya_notify_kick(uuid,uuid,text,boolean) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.ruqya_appt_kick()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function private.ruqya_appt_kick() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ruqya_notify_device()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.notify_devices where user_id = auth.uid() and coalesce(last_poll, created_at) < now() - interval '60 days';
  insert into public.notify_devices (user_id) values (auth.uid()) returning token into t;
  return t;
end $function$;
revoke all on function public.ruqya_notify_device() from public, anon, authenticated;
grant execute on function public.ruqya_notify_device() to authenticated;
grant execute on function public.ruqya_notify_device() to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_notify_due(p_secret text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
revoke all on function public.ruqya_notify_due(text) from public, anon, authenticated;
grant execute on function public.ruqya_notify_due(text) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_notify_get()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'remind_min', p.remind_min, 'on_new', coalesce(p.on_new, false), 'report', coalesce(p.report, false),
    'quiet_new', coalesce(p.quiet_new, false), 'quiet_rep', coalesce(p.quiet_rep, false),
    'admin', private.ruqya_admin_id(auth.uid()),
    'linked', exists (select 1 from private.ruqya_readers_of(auth.uid())),
    'vapid', (select c.vapid_public from private.notify_cfg c where c.id = 1),
    'subs', (select count(*) from public.push_subs s where s.user_id = auth.uid()))
  from (select 1) x left join public.notify_prefs p on p.user_id = auth.uid()
$function$;
revoke all on function public.ruqya_notify_get() from public, anon, authenticated;
grant execute on function public.ruqya_notify_get() to authenticated;
grant execute on function public.ruqya_notify_get() to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_notify_poll(p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare dv public.notify_devices; p public.notify_prefs; has_p boolean; since timestamptz; up jsonb := '[]'; nw jsonb := '[]';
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
  update public.notify_devices set last_poll = now() where token = p_token;
  return jsonb_build_object('remind_min', p.remind_min,
    'on_new', coalesce(p.on_new, false) or coalesce(p.report, false),
    'upcoming', up, 'news', nw);
end $function$;
revoke all on function public.ruqya_notify_poll(uuid) from public, anon, authenticated;
grant execute on function public.ruqya_notify_poll(uuid) to anon;
grant execute on function public.ruqya_notify_poll(uuid) to authenticated;
grant execute on function public.ruqya_notify_poll(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_notify_quiet(p_kind text, p_quiet boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_kind not in ('new', 'rep') then raise exception 'kind' using errcode = '22023'; end if;
  insert into public.notify_prefs as p (user_id, updated_at) values (auth.uid(), now()) on conflict (user_id) do nothing;
  update public.notify_prefs set
    quiet_new = case when p_kind = 'new' then coalesce(p_quiet, false) else quiet_new end,
    quiet_rep = case when p_kind = 'rep' then coalesce(p_quiet, false) else quiet_rep end,
    updated_at = now()
  where user_id = auth.uid();
end $function$;
revoke all on function public.ruqya_notify_quiet(text,boolean) from public, anon, authenticated;
grant execute on function public.ruqya_notify_quiet(text,boolean) to authenticated;
grant execute on function public.ruqya_notify_quiet(text,boolean) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_notify_report(p_on boolean, p_lang text DEFAULT 'az'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not private.ruqya_admin_id(auth.uid()) then raise exception 'Yalniz admin' using errcode = '42501'; end if;
  insert into public.notify_prefs as p (user_id, report, lang, updated_at)
  values (auth.uid(), coalesce(p_on, false), case when p_lang = 'ru' then 'ru' else 'az' end, now())
  on conflict (user_id) do update set report = excluded.report, lang = excluded.lang, updated_at = now();
end $function$;
revoke all on function public.ruqya_notify_report(boolean,text) from public, anon, authenticated;
grant execute on function public.ruqya_notify_report(boolean,text) to authenticated;
grant execute on function public.ruqya_notify_report(boolean,text) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_notify_set(p_remind integer, p_new boolean, p_lang text DEFAULT 'az'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_remind is not null and p_remind not between 5 and 1440 then raise exception 'remind_min' using errcode = '22023'; end if;
  insert into public.notify_prefs as p (user_id, remind_min, on_new, new_since, lang, updated_at)
  values (auth.uid(), p_remind, coalesce(p_new, false), case when p_new then now() end,
          case when p_lang = 'ru' then 'ru' else 'az' end, now())
  on conflict (user_id) do update set remind_min = excluded.remind_min, on_new = excluded.on_new,
    new_since = case when excluded.on_new and not p.on_new then now() when excluded.on_new then p.new_since end,
    lang = excluded.lang, updated_at = now();
end $function$;
revoke all on function public.ruqya_notify_set(integer,boolean,text) from public, anon, authenticated;
grant execute on function public.ruqya_notify_set(integer,boolean,text) to authenticated;
grant execute on function public.ruqya_notify_set(integer,boolean,text) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_push_gone(p_secret text, p_endpoints text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_secret is distinct from (select cron_secret from private.notify_cfg where id = 1) then raise exception 'denied' using errcode = '42501'; end if;
  delete from public.push_subs where endpoint = any (p_endpoints);
end $function$;
revoke all on function public.ruqya_push_gone(text,text[]) from public, anon, authenticated;
grant execute on function public.ruqya_push_gone(text,text[]) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_push_sub(p_endpoint text, p_p256dh text, p_auth text, p_ua text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, ua) values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(p_ua, 200))
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua, created_at = now();
  -- at most 10 browsers per person (the oldest go)
  delete from public.push_subs where user_id = auth.uid() and endpoint in
    (select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc offset 10);
end $function$;
revoke all on function public.ruqya_push_sub(text,text,text,text) from public, anon, authenticated;
grant execute on function public.ruqya_push_sub(text,text,text,text) to authenticated;
grant execute on function public.ruqya_push_sub(text,text,text,text) to service_role;

CREATE OR REPLACE FUNCTION public.ruqya_push_unsub(p_endpoint text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid() $function$;
revoke all on function public.ruqya_push_unsub(text) from public, anon, authenticated;
grant execute on function public.ruqya_push_unsub(text) to authenticated;
grant execute on function public.ruqya_push_unsub(text) to service_role;

create trigger ruqya_zkick after insert on public.appts for each row execute function private.ruqya_appt_kick();

-- the every-minute job (sends nothing until private.notify_cfg has keys again)
do $rb$ begin if to_regclass('cron.job') is not null then
  execute $q$select cron.schedule('ruqya-notify', '* * * * *', $job$
  select net.http_post(
    url := 'https://ldkhdeehrrajvgrtieal.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ruqya-cron', (select cron_secret from private.notify_cfg where id = 1)),
    body := '{}'::jsonb, timeout_milliseconds := 20000)
  where exists (select 1 from public.notify_prefs p join public.push_subs s on s.user_id = p.user_id where p.remind_min is not null or p.on_new or p.report)
    and exists (select 1 from private.notify_cfg where id = 1)
$job$)$q$;
end if; end $rb$;
