-- 18.12.2026 (round 4, database audit):
-- 1) A booking change that the row already has (two phones at once: both turn the same reserve into a booking, both
--    confirm, both cancel; or a phone whose copy is a few seconds old) was skipped by the trigger ruqya_a_noop (it
--    returned NULL), so the request got NO row back. The app reads «no row» as «this record is gone or you may not
--    change it»: it showed that error and put its screen back (e.g. the booking back to a reserve) until the reload.
--    Now such an update goes through and returns its row, but changes nothing: updated_at keeps its old value (the
--    poll does not fetch it again) and the journal writes nothing (ruqya_audit skips equal rows). The check runs last
--    among the BEFORE triggers (after ruqya_stamp), so it sees the row exactly as it would be stored.
--    stat_edits keeps its trigger (the app never sends an equal value there).
-- 2) ruqya_restore: two admins restoring the same deleted row at once — the second got «Bunu berpa etmek olmur:
--    duplicate key …» instead of «Artiq berpa olunub» (which the app understands and marks as restored).
-- Safe to run again. Undo: sql/rollback-2026-12-18-db-audit.sql.

create or replace function public.ruqya_keep_noop()
returns trigger language plpgsql set search_path = public as $$
begin
  -- nothing but updated_at differs: store the old updated_at (the row stays exactly as it was)
  if (to_jsonb(new) - 'updated_at') = (to_jsonb(old) - 'updated_at') then new.updated_at := old.updated_at; end if;
  return new;
end $$;
revoke all on function public.ruqya_keep_noop() from public, anon, authenticated;

drop trigger if exists ruqya_a_noop on public.appts;
drop trigger if exists ruqya_z_noop on public.appts;
create trigger ruqya_z_noop before update on public.appts for each row execute function public.ruqya_keep_noop();

create or replace function public.ruqya_restore(aid bigint)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare a public.audit_log; rec jsonb; ex boolean; iu uuid; iat timestamptz;
begin
  if not private.ruqya_is_admin() then raise exception 'Yalniz admin berpa edir' using errcode = '42501'; end if;
  select * into a from public.audit_log where id = aid;
  if a.id is null or a.op <> 'DELETE' or a.old is null then raise exception 'Berpa ucun qeyd yoxdur' using errcode = '22023'; end if;
  if a.tbl not in ('appts','expenses','product_sales','breaks','stat_edits','readers') then
    raise exception 'Bunu berpa etmek olmur' using errcode = '22023'; end if;
  rec := jsonb_build_object('id', a.row_id, 'created_at', now(), 'updated_at', now(), 'confirmed', false, 'settled', false,
           'share', 0, 'duration', 90, 'status', 'wait', 'note', '', 'phone', '', 'service', 'Ruqya', 'place', 'ofis') || a.old;
  if not (a.old ? 'created_by') then
    select uid, at into iu, iat from public.audit_log where tbl = a.tbl and row_id = a.row_id and op = 'INSERT' order by id limit 1;
    rec := rec || jsonb_strip_nulls(jsonb_build_object('created_by', iu, 'created_at', iat));
  end if;
  execute format('select exists(select 1 from public.%I where id::text = $1)', a.tbl) into ex using a.row_id;
  if ex then raise exception 'Artiq berpa olunub' using errcode = '23505'; end if;
  begin
    execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', a.tbl, a.tbl) using rec;
  exception when unique_violation or foreign_key_violation then
    if sqlerrm like 'Bu saat%' then raise; end if;
    -- 18.12: restored at the same moment by another admin (the row is there now)
    execute format('select exists(select 1 from public.%I where id::text = $1)', a.tbl) into ex using a.row_id;
    if ex then raise exception 'Artiq berpa olunub' using errcode = '23505'; end if;
    raise exception 'Bunu berpa etmek olmur: %', sqlerrm using errcode = '22023';
  end;
  return 'ok';
end $function$;
revoke all on function public.ruqya_restore(bigint) from public, anon;
grant execute on function public.ruqya_restore(bigint) to authenticated, service_role;
