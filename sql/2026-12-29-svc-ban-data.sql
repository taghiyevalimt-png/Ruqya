-- 29.12.2026 (owner), after sql/2026-12-29-svc-ban.sql: no «Ruqya» for Ruhanə, Aqşin and Dr. Günel, and their old «Ruqya» bookings
-- become «Masaj» (Ruhanə, Aqşin) / «Dr.Günel». Only the service changes; the length, the author and the day of writing stay.
-- The journal keeps every change (audit_log: old → new). Safe to run again. Rollback: sql/rollback-2026-12-29-svc-ban-data.sql.
insert into public.app_settings (id, value)
select 'svc_ban', jsonb_build_object('b', jsonb_object_agg(r.id::text, '["Ruqya"]'::jsonb))
  from public.readers r where btrim(r.name) in ('Ruhanə', 'Aqşin', 'Dr. Günel') having count(*) > 0
on conflict (id) do update set value = excluded.value;

update public.appts a set service = case when btrim(r.name) = 'Dr. Günel' then 'Dr.Günel' else 'Masaj' end
  from public.readers r
 where r.id = a.reader_id and btrim(r.name) in ('Ruhanə', 'Aqşin', 'Dr. Günel') and a.service in ('Ruqya', 'Ruqyə');
