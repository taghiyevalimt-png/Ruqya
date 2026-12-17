-- rollback of 2026-12-17-hold-rules.sql: the definitions of 2026-12-hold-30.sql and 2026-12-patient-links.sql
create or replace function public.ruqya_appt_hold()
returns trigger language plpgsql set search_path = public as $$
declare st timestamptz;
begin
  -- booked_at is the server's: only stamped when a reserve becomes a booking
  if tg_op = 'INSERT' then new.booked_at := null; else new.booked_at := old.booked_at; end if;
  if tg_op = 'UPDATE' and old.status = 'hold' and new.status in ('wait','paid') then new.booked_at := now(); end if;
  if new.status = 'hold' then
    if tg_op = 'UPDATE' and old.status <> 'hold' then
      raise exception 'Qayda: qebul rezerv ola bilmez' using errcode = '23514';
    end if;
    -- «Rezervi ləğv et»: the time is given back at once (hold_until moved to now); the row stays a reserve — it never
    -- was a booking, so it is no cancellation either
    if tg_op = 'UPDATE' and new.hold_until <= now() and new.hold_until < old.hold_until and new.date = old.date
       and new.time::text = old.time::text then return new; end if;
    if tg_op = 'INSERT' or new.hold_until is distinct from old.hold_until or new.date is distinct from old.date
       or new.time::text is distinct from old.time::text then
      st := ((new.date::text || ' ' || new.time::text)::timestamp at time zone 'Asia/Baku');
      if new.hold_until is null or new.hold_until <= now() or new.hold_until > now() + interval '31 days'
         or new.hold_until > st - interval '23 hours' then
        raise exception 'Qayda: rezerv muddeti' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.ruqya_appt_hold() from public, anon, authenticated;

create or replace function public.ruqya_patient_links(since date)
returns table(k text, rids uuid[], bys uuid[], fols smallint[])
language sql
stable
security invoker
set search_path = public
as $$
  select public.ruqya_pkey(a.phone, a.name) as k,
         array_agg(distinct a.reader_id) filter (where a.reader_id is not null) as rids,
         array_agg(distinct a.created_by) filter (where a.created_by is not null) as bys,
         array_agg(distinct a.follow) filter (where a.status in ('cancel', 'noshow') and coalesce(a.follow, 0) > 0) as fols
    from public.appts a
   where a.date >= greatest(since, current_date - 800)
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
   group by 1
$$;
revoke all on function public.ruqya_patient_links(date) from public, anon;
grant execute on function public.ruqya_patient_links(date) to authenticated;
