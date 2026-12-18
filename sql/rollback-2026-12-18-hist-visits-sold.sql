-- Rollback of sql/2026-12-18-hist-visits-sold.sql: ruqya_hist_visits without the «sold» column, as before 18.12.
drop function if exists public.ruqya_hist_visits(text, date, date);
create function public.ruqya_hist_visits(key text, before date, since date)
returns table(id uuid, reader_id uuid, date date, name text, phone text, status text, created_by uuid)
language sql stable set search_path = public as $$
  select a.id, a.reader_id, a.date, a.name, a.phone, (case when a.status = 'cancel' and coalesce(a.follow, 0) >= 3 then 'wait' else a.status end), a.created_by from public.appts a
  where a.id = any(private.ruqya_visit_ids(key, before, since))
  order by a.date desc, a.id limit 500 $$;
revoke all on function public.ruqya_hist_visits(text, date, date) from public;
revoke all on function public.ruqya_hist_visits(text, date, date) from anon;
grant execute on function public.ruqya_hist_visits(text, date, date) to authenticated;
grant execute on function public.ruqya_hist_visits(text, date, date) to service_role;
notify pgrst, 'reload schema';
select 'OK' as result;
