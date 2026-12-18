-- 18.12 (6): old visits of the patient card (ruqya_hist_visits) lost the ✅✅✅ «Satış edildi» mark: a sold booking
-- (status 'cancel' + follow >= 3) is returned as status 'wait' (a visit, owner 17.11 / 17.12) and nothing told the app
-- it was sold. The function now also returns a column «sold» (true only for such rows). Status stays as before, so the
-- installed app versions (they read the columns by name through PostgREST) keep working: they ignore the new column.
-- A changed return type needs DROP + CREATE; name, arguments, rights (authenticated, service_role; not anon/public),
-- SECURITY INVOKER (rows read with the caller's rights, RLS) and search_path are the same as before.
-- Rollback: sql/rollback-2026-12-18-hist-visits-sold.sql. Can run twice.
drop function if exists public.ruqya_hist_visits(text, date, date);
create function public.ruqya_hist_visits(key text, before date, since date)
returns table(id uuid, reader_id uuid, date date, name text, phone text, status text, created_by uuid, sold boolean)
language sql stable set search_path = public as $$
  select a.id, a.reader_id, a.date, a.name, a.phone,
         (case when a.status = 'cancel' and coalesce(a.follow, 0) >= 3 then 'wait' else a.status end), a.created_by,
         (a.status = 'cancel' and coalesce(a.follow, 0) >= 3)
    from public.appts a
   where a.id = any(private.ruqya_visit_ids(key, before, since))
   order by a.date desc, a.id limit 500 $$;
revoke all on function public.ruqya_hist_visits(text, date, date) from public;
revoke all on function public.ruqya_hist_visits(text, date, date) from anon;
grant execute on function public.ruqya_hist_visits(text, date, date) to authenticated;
grant execute on function public.ruqya_hist_visits(text, date, date) to service_role;
notify pgrst, 'reload schema';
select 'OK' as result;
