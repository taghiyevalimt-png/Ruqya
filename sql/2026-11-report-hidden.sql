-- 30.11.2026 («ошибки, в том числе будущие»): two numbers that did not match what the app shows.
-- 1) «Axşam hesabatı» (22:00) counted the bookings of the staff an admin keeps out of the statistics (staff.hide_stats,
--    Ayarlar → İşçilər), while Statistika → «Bu gün» leaves them out (stHidden in index.html). On the live data the
--    report said «yazıldı 32» for 29.11, the app 22. Now «yazıldı», «seans» and «ləğv» leave them out too; products
--    stay counted for everybody, as in the app's product table.
-- 2) The VIP mark (a gold star at 5+ visits, ruqya_patient_marks) did not count a cancelled booking marked
--    «Satış edildi» (follow = 3), which the patient's card and history count as a visit that took place
--    (ruqya_hist_patients_page, mapAppt). With the first such mark the card would show 5 visits and no star.
-- 3) More than 1000 rows (found 30.11, «future» errors): the server gives at most 1000 rows per answer. The VIP / «mine»
--    marks and an agent's contacts were read in one answer; the busiest agent writes ~9 new patients a day, so after
--    ~1000 own patients (about March 2027) marks and contacts would silently go missing. The app now reads them page
--    by page (index.html: marksLoad, loadMyContacts); here the contacts' own cap 5000 (≈ 1.5 years of one agent) is
--    raised to 50000 (the two-year window is the real limit).
-- Rights stay as they are. Rollback: sql/rollback-2026-11-report-hidden.sql.

create or replace function private.ruqya_day_report(lang text, d date)
returns text language plpgsql stable security definer set search_path to '' as $function$
declare w int; n int; x int; q int; m numeric; ms text;
begin
  select count(*) into w from public.appts a
   where (a.created_at at time zone 'Asia/Baku')::date = d and a.date >= d
     and not exists (select 1 from public.staff s where s.id = a.created_by and (s.role = 'specialist' or s.hide_stats));
  select count(*) filter (where a.status not in ('cancel','noshow') or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3)),
         count(*) filter (where a.status = 'noshow' or (a.status = 'cancel' and coalesce(a.follow, 0) < 3))
    into n, x from public.appts a where a.date = d
     and not exists (select 1 from public.staff s where s.id = a.created_by and s.hide_stats);
  select coalesce(sum(coalesce(ps.qty, 1)), 0), coalesce(sum(ps.amount), 0) into q, m from public.product_sales ps where ps.date = d;
  ms := case when round(m, 2) = trunc(m) then trunc(m)::text else rtrim(round(m, 2)::text, '0') end;
  if lang = 'ru' then
    return 'Отчёт за ' || extract(day from d)::int || ' ' || (array['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'])[extract(month from d)::int]
      || ': записано ' || w || ', сеансов ' || n || ', отмен ' || x || ', продажи ' || q || ' шт. — ' || ms || ' ₼';
  end if;
  return extract(day from d)::int || ' ' || (array['yanvar','fevral','mart','aprel','may','iyun','iyul','avqust','sentyabr','oktyabr','noyabr','dekabr'])[extract(month from d)::int]
    || ' hesabatı: yazıldı ' || w || ', seans ' || n || ', ləğv ' || x || ', satış ' || q || ' ədəd — ' || ms || ' ₼';
end $function$;
revoke all on function private.ruqya_day_report(text, date) from public, anon, authenticated;

create or replace function public.ruqya_patient_marks(min_vip integer default 5)
returns table(k text, vip boolean, mine boolean)
language plpgsql stable security invoker set search_path = public as $f$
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
end $f$;
revoke all on function public.ruqya_patient_marks(integer) from public, anon;
grant execute on function public.ruqya_patient_marks(integer) to authenticated;

create or replace function public.ruqya_my_contacts(since date)
returns table(name text, phone text)
language sql stable security invoker set search_path = public as $$
  select x.name, x.phone from (
    select distinct on (right(regexp_replace(a.phone, '\D', '', 'g'), 9)) a.name, a.phone, a.date
      from public.appts a
     where a.created_by = auth.uid()
       and a.date >= greatest(since, current_date - 800)
       and coalesce(btrim(a.phone), '') <> ''
     order by right(regexp_replace(a.phone, '\D', '', 'g'), 9), a.date desc, a.id
  ) x
  order by x.name
  limit 50000 $$;
revoke all on function public.ruqya_my_contacts(date) from public, anon;
grant execute on function public.ruqya_my_contacts(date) to authenticated;
