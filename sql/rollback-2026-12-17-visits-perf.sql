-- rollback of 2026-12-17-visits-perf.sql: the definitions of 2026-12-hold.sql (SECURITY INVOKER, under RLS; a «Satış edildi»
-- row is a visit from its day on); the two helpers in schema private are dropped. Grants stay as they were.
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

drop function if exists private.ruqya_marks_rows(integer);
drop function if exists private.ruqya_hist_page_rows(date, date, text, integer);
