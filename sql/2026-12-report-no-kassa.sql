-- 08.12.2026: Kassa was removed from the app (owner, 07.12) — the evening report no longer counts product sales
-- («satış 0 ədəd — 0 ₼» every evening). The product tables and their rows stay untouched.
create or replace function private.ruqya_day_report(lang text, d date)
returns text language plpgsql stable security definer set search_path to '' as $function$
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
revoke all on function private.ruqya_day_report(text, date) from public, anon, authenticated;
