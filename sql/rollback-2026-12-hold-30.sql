-- rollback of 2026-12-hold-30.sql: the limit back to 7 days (+1 day of slack). Reserves already standing longer stay
-- as they are (the rule is checked only when a reserve is written or its end changes).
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
      if new.hold_until is null or new.hold_until <= now() or new.hold_until > now() + interval '8 days'
         or new.hold_until > st - interval '23 hours' then
        raise exception 'Qayda: rezerv muddeti' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.ruqya_appt_hold() from public, anon, authenticated;
