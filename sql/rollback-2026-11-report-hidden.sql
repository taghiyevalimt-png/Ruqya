-- Rollback of sql/2026-11-report-hidden.sql: the evening report and the VIP marks as they were on 29.11.2026.
create or replace function private.ruqya_day_report(lang text, d date)
returns text language plpgsql stable security definer set search_path to '' as $function$
declare w int; n int; x int; q int; m numeric; ms text;
begin
  select count(*) into w from public.appts a
   where (a.created_at at time zone 'Asia/Baku')::date = d and a.date >= d
     and not exists (select 1 from public.staff s where s.id = a.created_by and s.role = 'specialist');
  select count(*) filter (where a.status not in ('cancel','noshow') or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3)),
         count(*) filter (where a.status = 'noshow' or (a.status = 'cancel' and coalesce(a.follow, 0) < 3))
    into n, x from public.appts a where a.date = d;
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
           count(*) filter (where a.status not in ('cancel','noshow') and a.date <= d) n,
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
  limit 5000 $$;
revoke all on function public.ruqya_my_contacts(date) from public, anon;
grant execute on function public.ruqya_my_contacts(date) to authenticated;
