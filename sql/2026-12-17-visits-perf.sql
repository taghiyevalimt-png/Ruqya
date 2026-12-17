-- 17.12.2026 (round 3): patients' visits — «Satış edildi» and speed.
-- 1) Owner 17.12 22:55: a «Satış edildi» row (status cancel + follow >= 3) is a patient VISIT (VIP count, history, first /
--    last visit) — but only once it is over (like done() in the app: its day is past, or today and time + duration are
--    past, Baku time). Until now the server counted a sold row as a visit as soon as its day came (VIP) or always
--    (history), also one later today. Other rows count as before. Statistics («Uğurlu», «Ləğv», «Yazdı») are untouched.
-- 2) Speed (R-1204-2, P-08): the work is done by two functions in schema "private" (not published by the API) that run
--    with the owner's rights, so row-level security no longer stands between the patient-key condition and its index
--    (appts_pkey_date): a page of «Pasiyentlər» reads only its own patients instead of all bookings of two years, and the
--    VIP marks compute the patient key once per name+phone instead of once per booking. They check the caller's rights
--    themselves, by the same rule as the read policies of appts (ruqya_appts_select + ruqya_no_anonymous): an anonymous
--    session or an account without a role gets nothing, an admin / agent sees all, a specialist only own column(s).
--    The public functions stay SECURITY INVOKER and only call them; anon may not call any of them.
-- Safe to run again. Undo: sql/rollback-2026-12-17-visits-perf.sql.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.ruqya_marks_rows(min_vip integer)
returns table(k text, vip boolean, mine boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
  d date := (now() at time zone 'Asia/Baku')::date;
  tm int := extract(hour from (now() at time zone 'Asia/Baku'))::int * 60 + extract(minute from (now() at time zone 'Asia/Baku'))::int;
  m int := greatest(coalesce(min_vip, 5), 2);
  all_ boolean; rs uuid[];
begin
  -- the read rule of appts (RLS): no anonymous session; admin / agent: all rows; specialist: own column(s); else none
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return; end if;
  all_ := coalesce(private.ruqya_sees_all(), false);
  rs := array(select private.ruqya_my_readers());
  if not all_ and cardinality(rs) = 0 then return; end if;
  return query
  select y.pk, sum(y.n) >= m, bool_or(y.my)
    from (select public.ruqya_pkey(g.phone, g.name) pk, g.n, g.my
            from (select a.phone, a.name,
                         count(*) filter (where a.date <= d and (a.status not in ('cancel','noshow')
                           -- «Satış edildi»: a visit once it is over
                           or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3
                               and (a.date < d or public.ruqya_min(a.time::text) + coalesce(a.duration, 90) <= tm)))) n,
                         coalesce(bool_or(a.created_by = me), false) my
                    from public.appts a
                   where a.date >= d - 800 and a.status <> 'hold'
                     and (all_ or a.reader_id = any(rs))
                   group by a.phone, a.name) g) y
   group by y.pk
  having sum(y.n) >= m or bool_or(y.my);
end $$;
revoke all on function private.ruqya_marks_rows(integer) from public, anon;
grant execute on function private.ruqya_marks_rows(integer) to authenticated;

create or replace function private.ruqya_hist_page_rows(before date, since date, after_k text, lim integer)
returns table(k text, name text, phone text, n integer, noshow integer, cancel integer, last date, first date, lastok date)
language plpgsql stable security definer set search_path = '' set plan_cache_mode = force_custom_plan as $$
declare d date := (now() at time zone 'Asia/Baku')::date;
  tm int := extract(hour from (now() at time zone 'Asia/Baku'))::int * 60 + extract(minute from (now() at time zone 'Asia/Baku'))::int;
  all_ boolean; rs uuid[];
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return; end if;
  all_ := coalesce(private.ruqya_sees_all(), false);
  rs := array(select private.ruqya_my_readers());
  if not all_ and cardinality(rs) = 0 then return; end if;
  return query
  select x.pk, x.nm, x.ph, x.nv::int, x.nn::int, x.nc::int, x.l, x.f, x.lo
    from (select public.ruqya_pkey(a.phone, a.name) pk,
                 (array_agg(a.name order by a.date desc, a.id))[1] nm,
                 (array_agg(a.phone order by a.date desc, a.id) filter (where coalesce(a.phone, '') <> ''))[1] ph,
                 count(*) filter (where v.ok) nv,
                 count(*) filter (where a.status = 'noshow') nn,
                 count(*) filter (where a.status = 'cancel' and coalesce(a.follow, 0) < 3) nc,
                 max(a.date) l,
                 min(a.date) filter (where v.ok) f,
                 max(a.date) filter (where v.ok) lo
            from public.appts a
            -- a visit: not cancelled / no-show; a «Satış edildi» once it is over
            cross join lateral (select (a.status not in ('cancel','noshow')
                                        or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3
                                            and (a.date < d or (a.date = d and public.ruqya_min(a.time::text) + coalesce(a.duration, 90) <= tm)))) ok) v
           where public.ruqya_pkey(a.phone, a.name) > coalesce(after_k, '')
             and a.date >= greatest(since, current_date - 800) and a.date < before and a.status <> 'hold'
             and (all_ or a.reader_id = any(rs))
           group by public.ruqya_pkey(a.phone, a.name)
           order by public.ruqya_pkey(a.phone, a.name)
           limit least(greatest(coalesce(lim, 1000), 1), 1000)) x
   order by x.pk;
end $$;
revoke all on function private.ruqya_hist_page_rows(date, date, text, integer) from public, anon;
grant execute on function private.ruqya_hist_page_rows(date, date, text, integer) to authenticated;

-- the API functions: same names, arguments and answers; run with the caller's rights and only hand over
create or replace function public.ruqya_patient_marks(min_vip integer default 5)
returns table(k text, vip boolean, mine boolean)
language sql stable security invoker set search_path = '' as $$
  select r.k, r.vip, r.mine from private.ruqya_marks_rows(min_vip) r $$;
revoke all on function public.ruqya_patient_marks(integer) from public, anon;
grant execute on function public.ruqya_patient_marks(integer) to authenticated, service_role;

create or replace function public.ruqya_hist_patients_page(before date, since date, after_k text default ''::text, lim integer default 1000)
returns table(k text, name text, phone text, n integer, noshow integer, cancel integer, last date, first date, lastok date)
language sql stable security invoker set search_path = '' as $$
  select r.k, r.name, r.phone, r.n, r.noshow, r.cancel, r.last, r.first, r.lastok
    from private.ruqya_hist_page_rows(before, since, after_k, lim) r $$;
revoke all on function public.ruqya_hist_patients_page(date, date, text, integer) from public, anon;
grant execute on function public.ruqya_hist_patients_page(date, date, text, integer) to authenticated, service_role;
