-- 19.12.2026 (owner 21:35): every cancelled booking shows who cancelled it and when — «Ləğv etdi: Nərmin, 18 dekabr, 17:40».
-- appts gets cancelled_by / cancelled_at. They are set by the server (never by the phone): when the status becomes
-- «cancel» or «noshow» — the person (auth.uid()) and now(); unchanged while it stays cancelled; cleared when the booking is
-- taken back. Agents cannot read audit_log (admin only), so the columns are on the row itself.
-- Old cancelled bookings: filled from audit_log (the last change into the current status; audit_log starts 11.11.2026).
-- Rollback: sql/rollback-2026-12-19-cancel-who.sql
begin;

alter table public.appts add column if not exists cancelled_by uuid, add column if not exists cancelled_at timestamptz;

create or replace function public.ruqya_cancel_mark() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  -- the phone cannot write these two columns: only this trigger (for the app's users) sets them
  if current_user in ('authenticated', 'anon') then
    if new.status in ('cancel', 'noshow') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
      new.cancelled_by := auth.uid();
      new.cancelled_at := now();
    elsif new.status in ('cancel', 'noshow') then
      new.cancelled_by := old.cancelled_by;
      new.cancelled_at := old.cancelled_at;
    else
      new.cancelled_by := null;
      new.cancelled_at := null;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.ruqya_cancel_mark() from public, anon, authenticated;

-- fill the old ones (before the trigger exists; the update runs as the owner, so ruqya_stamp only moves updated_at —
-- the phones then fetch these rows with their next small update)
update public.appts c set cancelled_by = l.uid, cancelled_at = l.at
from (
  select distinct on (a.row_id) a.row_id, a.uid, a.at, a.new->>'status' st
  from public.audit_log a
  where a.tbl = 'appts' and a.op in ('INSERT', 'UPDATE') and a.new->>'status' in ('cancel', 'noshow')
    and coalesce(a.old->>'status', '') is distinct from a.new->>'status'
  order by a.row_id, a.at desc
) l
where c.id::text = l.row_id and c.status = l.st and c.status in ('cancel', 'noshow') and c.cancelled_at is null;

drop trigger if exists ruqya_cancel_mark on public.appts;
create trigger ruqya_cancel_mark before insert or update on public.appts for each row execute function public.ruqya_cancel_mark();

grant select (cancelled_by, cancelled_at) on public.appts to authenticated;
commit;
