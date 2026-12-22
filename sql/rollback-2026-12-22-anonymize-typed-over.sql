-- Rollback of sql/2026-12-22-anonymize-typed-over.sql (fails, changing nothing, if a setting is already over 16 000 bytes).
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
  insert into public.audit_log (uid, tbl, op, row_id, new) values (auth.uid(), 'appts', 'ANON', null, jsonb_build_object('count', n));
  return n;
end $function$;

alter table public.app_settings drop constraint app_settings_value_check,
  add constraint app_settings_value_check check (jsonb_typeof(value) = 'object' and pg_column_size(value) <= 16000);
