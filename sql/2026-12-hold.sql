-- 11.12.2026 (owner 12:39): «Rezerv» — a time held for a client until he confirms.
-- A reserve is a row of appts with status 'hold' and hold_until (when the time is given back). While it lasts it takes
-- the time like a booking (ruqya_no_overlap); after hold_until it takes nothing and is shown nowhere but in «Rezervlər».
-- «Qəbula çevir» = status 'hold' → 'wait'; the server stamps booked_at then: «Yazdı» counts a converted reserve on the
-- day it became a booking (owner: «когда резерв стал записью»). A reserve is never a visit, a session or a
-- cancellation (statistics, VIP, patients' history).
-- Also: a «Gəlmədi» frees its time on the server too (since 09.12 the calendar and the app call it free; the server
-- still said «Bu saat artiq tutulub»).
-- Rollback: sql/rollback-2026-12-hold.sql.

alter table public.appts drop constraint if exists appts_status_check;
alter table public.appts add constraint appts_status_check check (status = any (array['wait','paid','cancel','noshow','hold']));
alter table public.appts add column if not exists hold_until timestamptz;
alter table public.appts add column if not exists booked_at timestamptz;
alter table public.appts drop constraint if exists ruqya_appts_hold;
alter table public.appts add constraint ruqya_appts_hold check (status <> 'hold' or hold_until is not null);

-- the same start time: a «Gəlmədi» and a reserve do not hold it in the unique index (a reserve is guarded by
-- ruqya_no_overlap while it lasts, under the advisory lock; a run-out one holds nothing)
drop index if exists public.appts_slot;
create unique index appts_slot on public.appts using btree (reader_id, date, "time") where status not in ('cancel','noshow','hold');

-- the rules of a reserve (before insert / update, after ruqya_appt_owner: who may change the row is checked there)
create or replace function public.ruqya_appt_hold()
returns trigger language plpgsql set search_path = public as $$
declare st timestamptz;
begin
  -- booked_at is the server's: only stamped when a reserve becomes a booking
  if tg_op = 'INSERT' then new.booked_at := null; else new.booked_at := old.booked_at; end if;
  if tg_op = 'UPDATE' and old.status = 'hold' and new.status in ('wait','paid') then new.booked_at := now(); end if;
  if new.status = 'hold' then
    if tg_op = 'UPDATE' and old.status <> 'hold' then
      raise exception 'Qayda: qebul rezerv ola bilmez' using errcode = '23514';
    end if;
    -- «Rezervi ləğv et»: the time is given back at once (hold_until moved to now); the row stays a reserve — it never
    -- was a booking, so it is no cancellation either
    if tg_op = 'UPDATE' and new.hold_until <= now() and new.hold_until < old.hold_until and new.date = old.date
       and new.time::text = old.time::text then return new; end if;
    if tg_op = 'INSERT' or new.hold_until is distinct from old.hold_until or new.date is distinct from old.date
       or new.time::text is distinct from old.time::text then
      st := ((new.date::text || ' ' || new.time::text)::timestamp at time zone 'Asia/Baku');
      if new.hold_until is null or new.hold_until <= now() or new.hold_until > now() + interval '8 days'
         or new.hold_until > st - interval '23 hours' then
        raise exception 'Qayda: rezerv muddeti' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ruqya_appt_hold on public.appts;
create trigger ruqya_appt_hold before insert or update on public.appts for each row execute function public.ruqya_appt_hold();
revoke all on function public.ruqya_appt_hold() from public, anon, authenticated;

-- the time: a cancelled one, a «Gəlmədi» and a reserve whose time is over take nothing; a reserve that becomes a
-- booking is checked again (the time may have been given to someone after the reserve ran out)
create or replace function public.ruqya_no_overlap()
returns trigger language plpgsql set search_path = public as $$
declare s integer; e integer;
begin
  if new.status in ('cancel','noshow') then return new; end if;
  if new.status = 'hold' and new.hold_until <= now() then return new; end if;
  if tg_op = 'UPDATE' and old.status not in ('cancel','noshow','hold') and new.reader_id is not distinct from old.reader_id
     and new.date is not distinct from old.date and new.time::text is not distinct from old.time::text
     and coalesce(new.duration, 90) = coalesce(old.duration, 90) then return new; end if;
  s := public.ruqya_min(new.time::text);
  if s is null then raise exception 'Saat duzgun deyil' using errcode = '23514'; end if;
  if new.reader_id is null or new.date is null then return new; end if;
  e := s + coalesce(new.duration, 90);
  perform pg_advisory_xact_lock(hashtextextended(new.reader_id::text || '|' || new.date::text, 0));
  if exists (select 1 from public.appts a where a.reader_id = new.reader_id and a.date = new.date
      and a.status not in ('cancel','noshow') and not (a.status = 'hold' and a.hold_until <= now()) and a.id <> new.id
      and public.ruqya_min(a.time::text) < e and public.ruqya_min(a.time::text) + coalesce(a.duration, 90) > s) then
    raise exception 'Bu saat artiq tutulub' using errcode = '23505';
  end if;
  return new;
end $$;

-- VIP / «mine»: a reserve is not a visit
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
     where a.date >= d - 800 and a.status <> 'hold'
     group by 1) x
   where x.n >= m or x.my;
end $$;

-- patients' history: no reserves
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
     and a.date >= greatest(since, current_date - 800) and a.date < before and a.status <> 'hold'
   group by public.ruqya_pkey(a.phone, a.name)
   order by public.ruqya_pkey(a.phone, a.name)
   limit least(greatest(coalesce(lim, 1000), 1), 1000);
end $$;

create or replace function private.ruqya_visit_ids(key text, before date, since date)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(s.id), '{}') from (
    select a.id from public.appts a
     where public.ruqya_pkey(a.phone, a.name) = key
       and a.date >= greatest(since, current_date - 800) and a.date < before and a.status <> 'hold'
       -- the same rule as the read policies of appts (ruqya_appts_read, ruqya_no_anonymous): even called by direct
       -- SQL it gives out only ids of rows the caller may read (stage 7 pentest F-1)
       and (private.ruqya_sees_all() or a.reader_id in (select private.ruqya_my_readers()))
       and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     order by a.date desc, a.id limit 500) s $$;
