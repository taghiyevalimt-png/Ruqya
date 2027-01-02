-- 02.01.2027 (owner: «Et»). Deleting an employee's account in Supabase wiped the author of all his «Qeydiyyat»
-- (registrations.created_by → auth.users ON DELETE SET NULL): they went to «Adsız» in the statistics. Bookings
-- (appts.created_by) never had such a link; now registrations have none either. Who writes is still checked by the
-- policy ruqya_reg_insert (created_by = the signed-in user). Safe to run twice.
set local lock_timeout = '5s';
alter table public.registrations drop constraint if exists registrations_created_by_fkey;
-- authors already wiped come back from the journal (kept for 2 years)
update public.registrations r set created_by = l.uid
  from public.audit_log l
 where r.created_by is null and l.tbl = 'registrations' and l.op = 'INSERT' and l.row_id = r.id::text and l.uid is not null;
