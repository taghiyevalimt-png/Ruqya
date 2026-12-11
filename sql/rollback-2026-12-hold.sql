-- Rollback of sql/2026-12-hold.sql. Reserves still standing are turned into cancelled rows first (status 'cancel'),
-- so no row is lost and the old status check fits again.
update public.appts set status = 'cancel' where status = 'hold';
drop trigger if exists ruqya_appt_hold on public.appts;
-- the old unique start time (status <> 'cancel'); if a booking was put meanwhile on the start of a «Gəlmədi», the old
-- index cannot be built — then the «Gəlmədi» stays outside it (nothing is changed or lost)
drop index if exists public.appts_slot;
do $$ begin
  begin
    create unique index appts_slot on public.appts using btree (reader_id, date, "time") where status <> 'cancel';
  exception when unique_violation then
    create unique index appts_slot on public.appts using btree (reader_id, date, "time") where status not in ('cancel','noshow');
  end;
end $$;
drop function if exists public.ruqya_appt_hold();
alter table public.appts drop constraint if exists ruqya_appts_hold;
alter table public.appts drop constraint if exists appts_status_check;
alter table public.appts add constraint appts_status_check check (status = any (array['wait','paid','cancel','noshow']));
alter table public.appts drop column if exists hold_until;
alter table public.appts drop column if exists booked_at;

create or replace function public.ruqya_no_overlap()
returns trigger language plpgsql set search_path = public as $$
declare s integer; e integer;
begin
  if new.status = 'cancel' then return new; end if;
  if tg_op = 'UPDATE' and old.status <> 'cancel' and new.reader_id is not distinct from old.reader_id and new.date is not distinct from old.date
     and new.time::text is not distinct from old.time::text and coalesce(new.duration, 90) = coalesce(old.duration, 90) then return new; end if;
  s := public.ruqya_min(new.time::text);
  if s is null then raise exception 'Saat duzgun deyil' using errcode = '23514'; end if;
  if new.reader_id is null or new.date is null then return new; end if;
  e := s + coalesce(new.duration, 90);
  perform pg_advisory_xact_lock(hashtextextended(new.reader_id::text || '|' || new.date::text, 0));
  if exists (select 1 from public.appts a where a.reader_id = new.reader_id and a.date = new.date and a.status <> 'cancel' and a.id <> new.id
      and public.ruqya_min(a.time::text) < e and public.ruqya_min(a.time::text) + coalesce(a.duration, 90) > s) then
    raise exception 'Bu saat artiq tutulub' using errcode = '23505';
  end if;
  return new;
end $$;

create or replace function public.ruqya_patient_marks(min_vip integer default 5)
returns table(k text, vip boolean, mine boolean) language plpgsql stable set search_path = public as $$
declare me uuid := auth.uid(); d date := (now() at time zone 'Asia/Baku')::date; m int := greatest(coalesce(min_vip, 5), 2);
begin
  if me is null then return; end if;
  return query
  select x.k, x.n >= m, x.my from (
    select public.ruqya_pkey(a.phone, a.name) k,
           count(*) filter (where (a.status not in ('cancel','noshow') or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3))
                              and a.date <= d) n,
           coalesce(bool_or(a.created_by = me), false) my
      from public.appts a
     where a.date >= d - 800
     group by 1) x
   where x.n >= m or x.my;
end $$;

create or replace function public.ruqya_hist_patients_page(before date, since date, after_k text default ''::text, lim integer default 1000)
returns table(k text, name text, phone text, n integer, noshow integer, cancel integer, last date, first date, lastok date)
language plpgsql stable set search_path = public set plan_cache_mode = force_custom_plan as $$
begin
  return query
select public.ruqya_pkey(a.phone, a.name),
         (array_agg(a.name order by a.date desc, a.id))[1],
         (array_agg(a.phone order by a.date desc, a.id) filter (where coalesce(a.phone,'') <> ''))[1],
         (count(*) filter (where (case when a.status = 'cancel' and coalesce(a.follow, 0) >= 3 then 'wait' else a.status end) not in ('cancel','noshow')))::int,
         (count(*) filter (where a.status = 'noshow'))::int,
         (count(*) filter (where (case when a.status = 'cancel' and coalesce(a.follow, 0) >= 3 then 'wait' else a.status end) = 'cancel'))::int,
         max(a.date),
         min(a.date) filter (where (case when a.status = 'cancel' and coalesce(a.follow, 0) >= 3 then 'wait' else a.status end) not in ('cancel','noshow')),
         max(a.date) filter (where (case when a.status = 'cancel' and coalesce(a.follow, 0) >= 3 then 'wait' else a.status end) not in ('cancel','noshow'))
    from public.appts a
   where public.ruqya_pkey(a.phone, a.name) > coalesce(after_k, '')
     and a.date >= greatest(since, current_date - 800) and a.date < before
   group by public.ruqya_pkey(a.phone, a.name)
   order by public.ruqya_pkey(a.phone, a.name)
   limit least(greatest(coalesce(lim, 1000), 1), 1000);
end $$;

create or replace function private.ruqya_visit_ids(key text, before date, since date)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(s.id), '{}') from (
    select a.id from public.appts a
     where public.ruqya_pkey(a.phone, a.name) = key
       and a.date >= greatest(since, current_date - 800) and a.date < before
       -- the same rule as the read policies of appts (ruqya_appts_read, ruqya_no_anonymous): even called by direct
       -- SQL it gives out only ids of rows the caller may read (stage 7 pentest F-1)
       and (private.ruqya_sees_all() or a.reader_id in (select private.ruqya_my_readers()))
       and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     order by a.date desc, a.id limit 500) s $$;
