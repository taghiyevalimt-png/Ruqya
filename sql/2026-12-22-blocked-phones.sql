-- 22.12.2026 (owner): «Qara siyahı» — an admin blocks a patient's number; agents and specialists cannot book it any more.
-- 1) public.blocked_phones: everybody with a role reads it, only admins add and remove, nobody changes a row. k (the last
--    9 digits), blocked_by and created_at are the server's. Realtime, journal and throttle like the other tables.
-- 2) ruqya_blocked (trigger on appts): a non-admin gets «Pasiyent qara siyahidadir» (P0001) for a new booking / reserve of a
--    blocked number, for typing such a number into a booking, for taking a cancelled one back, for making a booking out of a
--    reserve, for making a reserve longer and for moving an old visit to a coming day. The rest (time, note, ✅, cancel, delete) stays allowed.
-- 3) ruqya_patient_marks: + cx, the patient's cancelled bookings (not «Satış edildi», not «Gəlmədi»); a patient with 2 or
--    more is in the answer too. Old app versions read k, vip, mine as before.
-- 4) ruqya_anonymize / ruqya_scrub: the patient's row in the black list and its journal are cleaned too.
-- Safe to run again, deletes nothing. Rollback: sql/rollback-2026-12-22-blocked-phones.sql.
-- Check: tests/t/99-1222e-blocked-db.js

-- ---------- 1) the table ----------
create table if not exists public.blocked_phones (
  id         uuid primary key default gen_random_uuid(),
  phone      text not null check (length(phone) <= 40),
  k          text not null check (k ~ '^[0-9]{7,9}$'),
  name       text not null default '' check (length(name) <= 100),
  note       text not null default '' check (length(note) <= 300),
  blocked_by uuid default auth.uid(),
  created_at timestamptz default now()
);
create unique index if not exists blocked_phones_k_u on public.blocked_phones (k);
alter table public.blocked_phones enable row level security;
drop policy if exists ruqya_no_anonymous on public.blocked_phones;
create policy ruqya_no_anonymous on public.blocked_phones as restrictive for all to authenticated
  using (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists ruqya_blocked_select on public.blocked_phones;
create policy ruqya_blocked_select on public.blocked_phones for select to authenticated
  using ((select private.ruqya_has_role()));
drop policy if exists ruqya_blocked_insert on public.blocked_phones;
create policy ruqya_blocked_insert on public.blocked_phones for insert to authenticated
  with check ((select private.ruqya_is_admin()));
drop policy if exists ruqya_blocked_delete on public.blocked_phones;
create policy ruqya_blocked_delete on public.blocked_phones for delete to authenticated
  using ((select private.ruqya_is_admin()));
revoke all on public.blocked_phones from public, anon, authenticated;
grant select, delete on public.blocked_phones to authenticated;
grant insert (id, phone, name, note) on public.blocked_phones to authenticated;

-- the digits of a phone field; Arabic, Persian and full-width digits count as 0-9 (the app turns them itself)
create or replace function private.ruqya_phone_digits(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(translate(coalesce(p, ''), U&'\0660\0661\0662\0663\0664\0665\0666\0667\0668\0669\06F0\06F1\06F2\06F3\06F4\06F5\06F6\06F7\06F8\06F9\FF10\FF11\FF12\FF13\FF14\FF15\FF16\FF17\FF18\FF19', '012345678901234567890123456789'), '[^0-9]', '', 'g') $$;
revoke all on function private.ruqya_phone_digits(text) from public, anon, authenticated;

-- the server's own columns
create or replace function public.ruqya_blocked_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.k := right(private.ruqya_phone_digits(new.phone), 9);
  if length(new.k) < 7 then raise exception 'Qayda: telefon' using errcode = '23514'; end if;
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.blocked_by := auth.uid();
    new.created_at := now();
  end if;
  return new;
end $$;
revoke all on function public.ruqya_blocked_stamp() from public, anon, authenticated;
drop trigger if exists ruqya_stamp on public.blocked_phones;
create trigger ruqya_stamp before insert or update on public.blocked_phones for each row execute function public.ruqya_blocked_stamp();
drop trigger if exists ruqya_audit on public.blocked_phones;
create trigger ruqya_audit after insert or update or delete on public.blocked_phones for each row execute function public.ruqya_audit();
drop trigger if exists ruqya_zthrottle on public.blocked_phones;
create trigger ruqya_zthrottle after insert or update or delete on public.blocked_phones for each row execute function public.ruqya_throttle();

do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'blocked_phones') then
    alter publication supabase_realtime add table public.blocked_phones; end if;
end $$;

-- ---------- 2) no booking for a blocked number ----------
-- does a phone field (any form, also two numbers in it) hold the blocked number? The app uses the same rule.
create or replace function private.ruqya_phone_hit(p_phone text, p_k text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(case when length(p_k) = 9 then strpos(private.ruqya_phone_digits(p_phone), p_k) > 0
                       when length(p_k) between 7 and 8 then right(private.ruqya_phone_digits(p_phone), 9) = p_k end, false) $$;
revoke all on function private.ruqya_phone_hit(text, text) from public, anon, authenticated;

-- The name puts it after ruqya_appt_hold / _owner / _rules (somebody else's booking and a wrong form are refused as before)
-- and before ruqya_no_overlap (no lock on the day; «blocked» is said, not «time taken»).
create or replace function public.ruqya_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare fresh boolean := true;   -- a new booking / reserve, one taken back, a reserve converted or made longer
begin
  if new.status in ('cancel', 'noshow') then return new; end if;
  if tg_op = 'UPDATE' then
    fresh := (old.status in ('cancel', 'noshow', 'hold') and new.status <> old.status)
      or (new.status = 'hold' and old.status = 'hold' and new.hold_until > old.hold_until)
      -- an old visit moved to today or a coming day is a new booking
      or (old.date < (now() at time zone 'Asia/Baku')::date and new.date >= (now() at time zone 'Asia/Baku')::date);
    if not fresh and new.phone is not distinct from old.phone then return new; end if;
  end if;
  -- an account without a role is refused by RLS, which comes after this trigger: it must not learn here who is blocked
  if auth.uid() is null or private.ruqya_is_admin() or not private.ruqya_has_role() then return new; end if;
  -- a booking that had the blocked number before keeps it, also written otherwise or beside another number (as in the app)
  if not exists (select 1 from public.blocked_phones b where private.ruqya_phone_hit(new.phone, b.k)
                   and (fresh or not private.ruqya_phone_hit(old.phone, b.k))) then return new; end if;
  -- the app saves with an upsert and repeats it when the answer was lost: this trigger runs for the INSERT part also when
  -- the booking is already there; then the UPDATE part decides (or the primary key refuses). The lock: the row cannot be
  -- deleted in between, which would make this a new booking.
  if tg_op = 'INSERT' then
    perform 1 from public.appts a where a.id = new.id for update;
    if found then return new; end if;
  end if;
  raise exception 'Pasiyent qara siyahidadir' using errcode = 'P0001';
end $$;
revoke all on function public.ruqya_blocked() from public, anon, authenticated;
drop trigger if exists ruqya_blocked on public.appts;
create trigger ruqya_blocked before insert or update on public.appts for each row execute function public.ruqya_blocked();

-- ---------- 3) marks: + cx ----------
-- a new answer column needs drop + create; one statement, so no phone meets a moment without the function
do $do$ begin
  drop function if exists public.ruqya_patient_marks(integer);
  drop function if exists private.ruqya_marks_rows(integer);

  create function private.ruqya_marks_rows(min_vip integer)
  returns table(k text, vip boolean, mine boolean, cx integer)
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
  select y.pk, sum(y.n) >= m, bool_or(y.my), sum(y.c)::int
    from (select public.ruqya_pkey(g.phone, g.name) pk, g.n, g.my, g.c
            from (select a.phone, a.name,
                         count(*) filter (where a.date <= d and (a.status not in ('cancel','noshow')
                           -- «Satış edildi»: a visit once it is over
                           or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3
                               and (a.date < d or public.ruqya_min(a.time::text) + coalesce(a.duration, 90) <= tm)))) n,
                         -- 22.12: cancelled («Ləğv»; not «Satış edildi», not «Gəlmədi»)
                         count(*) filter (where a.status = 'cancel' and coalesce(a.follow, 0) < 3) c,
                         coalesce(bool_or(a.created_by = me), false) my
                    from public.appts a
                   where a.date >= d - 800 and a.status <> 'hold'
                     and (all_ or a.reader_id = any(rs))
                   group by a.phone, a.name) g) y
   group by y.pk
  having sum(y.n) >= m or bool_or(y.my) or sum(y.c) >= 2;
end $$;
  revoke all on function private.ruqya_marks_rows(integer) from public, anon;
  grant execute on function private.ruqya_marks_rows(integer) to authenticated;

  create function public.ruqya_patient_marks(min_vip integer default 5)
  returns table(k text, vip boolean, mine boolean, cx integer)
  language sql stable security invoker set search_path = '' as $$
  select r.k, r.vip, r.mine, r.cx from private.ruqya_marks_rows(min_vip) r $$;
  revoke all on function public.ruqya_patient_marks(integer) from public, anon;
  grant execute on function public.ruqya_patient_marks(integer) to authenticated, service_role;
end $do$;

-- ---------- 4) deleting a patient's data ----------
CREATE OR REPLACE FUNCTION public.ruqya_scrub(j jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case when j is null then null else j || jsonb_strip_nulls(jsonb_build_object(
    'name', case when j ? 'name' then to_jsonb('Anonim'::text) end,
    'phone', case when j ? 'phone' then to_jsonb(''::text) end,
    'k', case when j ? 'k' then to_jsonb(''::text) end,
    'note', case when j ? 'note' then to_jsonb(''::text) end)) end $function$;

CREATE OR REPLACE FUNCTION public.ruqya_anonymize(key text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ids text[]; n int; t0 timestamptz := now(); phs text[]; nm text; bk text; used boolean;
begin
  if not private.ruqya_is_admin() then raise exception 'Yalniz admin anonimlesdirir' using errcode = '42501'; end if;
  if key is null or length(key) < 2 then raise exception 'Pasiyent yoxdur' using errcode = '22023'; end if;
  select array_agg(id::text) into ids from public.appts where public.ruqya_pkey(phone, name) = key;
  ids := coalesce(ids, '{}') || coalesce((select array_agg(distinct row_id) from public.audit_log
    where tbl = 'appts' and op = 'DELETE' and public.ruqya_pkey(old->>'phone', old->>'name') = key), '{}');
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then raise exception 'Pasiyent yoxdur' using errcode = '22023'; end if;
  -- 22.12: every form of the patient's number(s), read before they are wiped (for the black list below)
  phs := array(select a.phone from public.appts a where public.ruqya_pkey(a.phone, a.name) = key
         union select l.old->>'phone' from public.audit_log l where l.tbl = 'appts' and l.op = 'DELETE' and public.ruqya_pkey(l.old->>'phone', l.old->>'name') = key
         union select l.old->>'phone' from public.audit_log l where l.renamed and public.ruqya_pkey(l.old->>'phone', l.old->>'name') = key);
  nm := case when left(key, 1) = 'p' then substr(key, strpos(key, '|') + 1) else substr(key, 2) end;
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
  -- 22.12: the black list and its journal (also of a number unblocked before). First which blocked numbers are this
  -- patient's, then each of them once (never all bookings for every journal row). The number goes, unless a booking of
  -- somebody else (a relative) still has it: then it stays blocked, without this patient's name and note.
  for bk in select q.k from (select x.k from public.blocked_phones x
                             union select coalesce(l.new, l.old)->>'k' from public.audit_log l where l.tbl = 'blocked_phones') q
             where exists (select 1 from unnest(phs) p where private.ruqya_phone_hit(p, q.k)) loop
    used := exists (select 1 from public.appts a where a.phone <> '' and private.ruqya_phone_hit(a.phone, bk));
    if used then
      update public.blocked_phones b set name = 'Anonim', note = '' where b.k = bk and public.ruqya_pnorm(b.name) = nm;
      delete from public.audit_log l where l.tbl = 'blocked_phones' and l.op = 'UPDATE' and l.at >= t0;
    else
      delete from public.blocked_phones b where b.k = bk;
    end if;
    update public.audit_log l set old = public.ruqya_scrub(l.old), new = public.ruqya_scrub(l.new)
     where l.tbl = 'blocked_phones' and coalesce(l.new, l.old)->>'k' = bk
       and (not used or public.ruqya_pnorm(coalesce(l.new, l.old)->>'name') = nm);
  end loop;
  insert into public.audit_log (uid, tbl, op, row_id, new) values (auth.uid(), 'appts', 'ANON', null, jsonb_build_object('count', n));
  return n;
end $function$;

notify pgrst, 'reload schema';
