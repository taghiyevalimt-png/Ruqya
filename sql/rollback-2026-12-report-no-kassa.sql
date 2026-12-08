-- Rollback of 2026-12-report-no-kassa.sql: the evening report with the product sales part again (as 30.11).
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
