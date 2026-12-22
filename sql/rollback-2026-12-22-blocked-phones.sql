-- Rollback of sql/2026-12-22-blocked-phones.sql: the black list and its rows are gone (admins must block again after a new
-- install), agents can book every number, ruqya_patient_marks answers without cx, ruqya_anonymize / ruqya_scrub are those of
-- 2026-12-22-anonymize-typed-over.sql. What the journal says about the black list stays (for its 2 years).
-- An app version that shows the black list must be taken back first.
drop trigger if exists ruqya_blocked on public.appts;
drop function if exists public.ruqya_blocked();
drop table if exists public.blocked_phones;   -- also leaves the realtime publication
drop function if exists public.ruqya_blocked_stamp();

do $do$ begin
drop function if exists public.ruqya_patient_marks(integer);
drop function if exists private.ruqya_marks_rows(integer);
create function private.ruqya_marks_rows(min_vip integer)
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

create function public.ruqya_patient_marks(min_vip integer default 5)
returns table(k text, vip boolean, mine boolean)
language sql stable security invoker set search_path = '' as $$
  select r.k, r.vip, r.mine from private.ruqya_marks_rows(min_vip) r $$;
revoke all on function public.ruqya_patient_marks(integer) from public, anon;
grant execute on function public.ruqya_patient_marks(integer) to authenticated, service_role;
end $do$;

CREATE OR REPLACE FUNCTION public.ruqya_scrub(j jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case when j is null then null else j || jsonb_strip_nulls(jsonb_build_object(
    'name', case when j ? 'name' then to_jsonb('Anonim'::text) end,
    'phone', case when j ? 'phone' then to_jsonb(''::text) end,
    'note', case when j ? 'note' then to_jsonb(''::text) end)) end $function$;

CREATE OR REPLACE FUNCTION public.ruqya_anonymize(key text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ids text[]; n int; t0 timestamptz := now();
begin
  if not private.ruqya_is_admin() then raise exception 'Yalniz admin anonimlesdirir' using errcode = '42501'; end if;
  if key is null or length(key) < 2 then raise exception 'Pasiyent yoxdur' using errcode = '22023'; end if;
  select array_agg(id::text) into ids from public.appts where public.ruqya_pkey(phone, name) = key;
  ids := coalesce(ids, '{}') || coalesce((select array_agg(distinct row_id) from public.audit_log
    where tbl = 'appts' and op = 'DELETE' and public.ruqya_pkey(old->>'phone', old->>'name') = key), '{}');
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'Pasiyent yoxdur' using errcode = '22023'; end if;
  update public.appts set name = 'Anonim', phone = '', note = '' where id::text = any(ids);
  delete from public.audit_log where tbl = 'appts' and op = 'UPDATE' and row_id = any(ids) and at >= t0;
  update public.audit_log set old = public.ruqya_scrub(old), new = public.ruqya_scrub(new) where tbl = 'appts' and row_id = any(ids);
  -- 22.12: a booking of this patient typed over with another one: only this patient's side of its journal
  update public.audit_log l set
      old = case when public.ruqya_pkey(l.old->>'phone', l.old->>'name') = key then public.ruqya_scrub(l.old) else l.old end,
      new = case when public.ruqya_pkey(l.new->>'phone', l.new->>'name') = key then public.ruqya_scrub(l.new) else l.new end
   where l.tbl = 'appts' and l.row_id <> all(ids)
     and l.row_id in (select x.row_id from public.audit_log x
                      where x.renamed and public.ruqya_pkey(x.old->>'phone', x.old->>'name') = key);
  insert into public.audit_log (uid, tbl, op, row_id, new) values (auth.uid(), 'appts', 'ANON', null, jsonb_build_object('count', n));
  return n;
end $function$;
drop function if exists private.ruqya_phone_hit(text, text);
drop function if exists private.ruqya_phone_digits(text);

notify pgrst, 'reload schema';
