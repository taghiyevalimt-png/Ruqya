-- Rollback of sql/2026-12-29-svc-ban-data.sql: the bookings changed by it get «Ruqya» back (read from the journal: changes without a
-- user, 29.12.2026), unless their service was changed again since. Run it before sql/rollback-2026-12-29-svc-ban.sql.
delete from public.app_settings where id = 'svc_ban';
update public.appts a set service = l.old ->> 'service'
  from public.audit_log l
 where l.tbl = 'appts' and l.op = 'UPDATE' and l.uid is null and l.row_id = a.id::text
   and l.at >= '2026-12-29 00:00+04' and l.at < '2026-12-30 00:00+04'
   and l.old ->> 'service' in ('Ruqya', 'Ruqyə') and l.new ->> 'service' in ('Masaj', 'Dr.Günel') and a.service = l.new ->> 'service';
