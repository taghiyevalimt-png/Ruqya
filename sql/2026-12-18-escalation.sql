-- 18.12.2026 (round 7, security pass 2 — role escalation probes on a copy of the database):
-- 1) The record number (id) of a booking, a break or a statistics correction could be changed by a direct request
--    (UPDATE … SET id = …): by the author of a booking, by an agent with an edit grant («edit_grants») on someone
--    else's booking, by any agent on any break, by an agent on his own statistics corrections. The app never does it
--    (its upserts send the same id). A changed id breaks the journal (row_id: the history of the old number is cut off,
--    and the id is not even shown in the change), leaves a «ghost» copy on the other phones (realtime gives a row with a
--    new number; the old one stays until a full reload), and lets the new number take the id of a deleted booking so
--    that the admin's «Bərpa et» answers «Artiq berpa olunub» without restoring anything.
--    Now a staff request (roles authenticated / anon) cannot change id on appts, breaks, stat_edits; the server
--    (postgres, service_role, ruqya_restore) is not affected.
-- 2) appts.share had no bounds (price has 0…1 000 000): a direct request could store -1e30 or a 300-digit number in
--    its own booking. The app always writes 0 (all live rows are 0, checked 18.12), so the same bounds as price.
-- Safe to run again. Undo: sql/rollback-2026-12-18-escalation.sql.

create or replace function public.ruqya_keep_id()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and new.id is distinct from old.id then
    raise exception 'Qeydin nomresi deyismir' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.ruqya_keep_id() from public, anon, authenticated;

drop trigger if exists ruqya_a_keep_id on public.appts;
create trigger ruqya_a_keep_id before update of id on public.appts for each row execute function public.ruqya_keep_id();
drop trigger if exists ruqya_a_keep_id on public.breaks;
create trigger ruqya_a_keep_id before update of id on public.breaks for each row execute function public.ruqya_keep_id();
drop trigger if exists ruqya_a_keep_id on public.stat_edits;
create trigger ruqya_a_keep_id before update of id on public.stat_edits for each row execute function public.ruqya_keep_id();

alter table public.appts drop constraint if exists ruqya_appts_share;
alter table public.appts add constraint ruqya_appts_share check (share is null or (share >= 0 and share <= 1000000));
