-- 03.12.2026 (owner): a filter in every block of «Pasiyentlər» — by specialist, by sales agent, by reminder level
-- (✅ / ✅✅ / ✅✅✅ «Satış edildi»). The app keeps only the last weeks of bookings; older visits come as a summary
-- without specialist and author. This function gives, per patient (the same key as ruqya_pkey), the specialists
-- (reader_id), the authors (created_by) and the reminder levels of the cancelled bookings of the last two years.
-- SECURITY INVOKER: the read policies of appts apply as for the caller (a specialist gets only his own sessions).
-- Paging like ruqya_patient_marks: PostgREST order=k + offset/limit (at most 1000 rows per answer).
-- Rollback: sql/rollback-2026-12-patient-links.sql
create or replace function public.ruqya_patient_links(since date)
returns table(k text, rids uuid[], bys uuid[], fols smallint[])
language sql
stable
security invoker
set search_path = public
as $$
  select public.ruqya_pkey(a.phone, a.name) as k,
         array_agg(distinct a.reader_id) filter (where a.reader_id is not null) as rids,
         array_agg(distinct a.created_by) filter (where a.created_by is not null) as bys,
         array_agg(distinct a.follow) filter (where a.status in ('cancel', 'noshow') and coalesce(a.follow, 0) > 0) as fols
    from public.appts a
   where a.date >= greatest(since, current_date - 800)
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
   group by 1
$$;
revoke all on function public.ruqya_patient_links(date) from public, anon;
grant execute on function public.ruqya_patient_links(date) to authenticated;
