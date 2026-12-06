-- Mərkəz, 2026-12-06 (owner: «она заходит, меняет только имя пациента, затем отправляет в группу будто сегодня записала …
-- отдельно подробно такие случаи тоже показывало в tarix dəyişiklikləri»).
-- 1) audit_log.renamed (stored, generated): a booking's patient name or phone was changed — the journal's block shows
--    these next to the changes of day, with when and by whom the booking was first written. Lines already kept get it too.
-- 2) A changed booking's journal line also keeps the patient's phone (as name, day, time and specialist), so the proof
--    shows whose phone the booking had even when only the name was changed. Only lines written from now on.
-- Safe to run more than once. To undo: rollback-2026-12-audit-renames.sql.
alter table public.audit_log add column if not exists renamed boolean
  generated always as (tbl = 'appts' and op = 'UPDATE' and ((old ->> 'name') is distinct from (new ->> 'name') or (old ->> 'phone') is distinct from (new ->> 'phone'))) stored;
create index if not exists audit_log_renamed on public.audit_log (id) where renamed;
create or replace function public.ruqya_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; ctx text[]; k text; od jsonb := '{}'; nd jsonb := '{}';
  skip constant text[] := array['updated_at','created_at','created_by','updated_by','id'];
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (uid, tbl, op, row_id, new) values (auth.uid(), tg_table_name, tg_op, new.id::text, to_jsonb(new) - skip);
  elsif tg_op = 'DELETE' then
    insert into public.audit_log (uid, tbl, op, row_id, old) values (auth.uid(), tg_table_name, tg_op, old.id::text, to_jsonb(old));
  else
    o := to_jsonb(old) - skip; n := to_jsonb(new) - skip;
    if o is distinct from n then
      ctx := case tg_table_name
        when 'appts' then array['name','phone','date','time','reader_id']
        when 'expenses' then array['title','amount']
        when 'product_sales' then array['amount','date','names']
        when 'readers' then array['name','archived','color']
        when 'staff' then array['name','role']
        when 'breaks' then array['title','start_time','end_time','reader_id']
        when 'stat_edits' then array['agent_id','col','per','period_start','value']
        when 'products' then array['name']
        when 'registrations' then array['phone']
        else array[]::text[] end;
      for k in select key from jsonb_each(n) loop
        if (o -> k) is distinct from (n -> k) or k = any(ctx) then
          od := od || jsonb_build_object(k, o -> k); nd := nd || jsonb_build_object(k, n -> k);
        end if;
      end loop;
      insert into public.audit_log (uid, tbl, op, row_id, old, new) values (auth.uid(), tg_table_name, tg_op, new.id::text, od, nd);
    end if;
  end if;
  if random() < 0.005 then
    delete from public.audit_log where id in (select id from public.audit_log where at < now() - interval '2 years 1 day' order by id limit 2000);
  end if;
  return null;
end $$;
revoke all on function public.ruqya_audit() from public, anon, authenticated;
select 'OK' as result;
