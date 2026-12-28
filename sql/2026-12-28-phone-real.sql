-- 28.12.2026 (owner): a booking is accepted only with a number that looks real («N», «678», «.», «0000» are refused).
-- ruqya_appt_rules: + «Qayda: telefon nomre» for a new booking, a changed number and a reserve turned into a booking.
-- A reserve (hold) may still be written without a real number; old bookings keep theirs until the number is changed.
-- private.ruqya_phone_real is looser than the app's phoneReal(): it never refuses a number that the app takes.
-- Changes no rows. Run sql/2026-12-28-phone-real-hold.sql after it, also when this file is run again (in a list of names that file
-- stands first): this one alone lets a reserve be written without a real number. Rollback: sql/rollback-2026-12-28-phone-real.sql. Check: tests/t/99-1228b-phone-real-db.js
create or replace function private.ruqya_phone_real(p_phone text) returns boolean
language sql immutable set search_path = '' as $$
  -- the whole field, or any piece of it between letters, commas and slashes («yoldaşı 050 …», «050 … / 055 …»)
  select coalesce(bool_or(case
    when length(x.d) < 9 or x.d ~ '^(\d)\1*$' then false
    -- Azerbaijan: 994 / 0 / nothing, a known code, 7 digits not starting with 0
    when length(x.d) = 9 then x.d ~ '^(10|5[015]|60|7[07]|99|12|18|2[0-6]|36)[1-9][0-9]{6}'
    when x.d ~ '^(994|0)' then
      regexp_replace(x.d, '^(994)?0?', '') ~ '^(10|5[015]|60|7[07]|99|12|18|2[0-6]|36)[1-9][0-9]{6}'
      -- more digits than one number has: two numbers, the app looks at each
      or length(x.d) > 15 or (length(x.d) > 11 and x.d !~ '^994')
    else length(x.d) >= 10 end), false)
  from (select regexp_replace(regexp_replace(regexp_replace(s, '\([0-9]{1,3}\)\s*$', ''), '[^0-9]', '', 'g'), '^00', '') as d
          -- Arabic, Persian and full-width digits count as 0-9 (as in ruqya_phone_digits)
          from (select translate(coalesce(p_phone, ''), U&'\0660\0661\0662\0663\0664\0665\0666\0667\0668\0669\06F0\06F1\06F2\06F3\06F4\06F5\06F6\06F7\06F8\06F9\FF10\FF11\FF12\FF13\FF14\FF15\FF16\FF17\FF18\FF19', '012345678901234567890123456789') as p) t,
               unnest(array_append(regexp_split_to_array(t.p, '[^-0-9 ()+.]+'), t.p)) s) x $$;
revoke all on function private.ruqya_phone_real(text) from public, anon;
grant execute on function private.ruqya_phone_real(text) to authenticated;

create or replace function public.ruqya_appt_rules() returns trigger
language plpgsql set search_path = 'public' as $function$
declare s int; d int;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'INSERT' or new.name is distinct from old.name then
    if btrim(coalesce(new.name, '')) = '' then raise exception 'Qayda: ad bos' using errcode = '23514'; end if;
  end if;
  if (tg_op = 'INSERT' or new.phone is distinct from old.phone) and btrim(coalesce(new.phone, '')) = ''
     and new.name is distinct from 'Anonim' then
    raise exception 'Qayda: telefon' using errcode = '23514'; end if;
  -- 28.12.2026 (owner): a number that looks real; a reserve may wait for it until it becomes a booking
  if new.status not in ('hold', 'cancel', 'noshow')
     and (tg_op = 'INSERT' or new.phone is distinct from old.phone or old.status = 'hold')
     and not (tg_op = 'UPDATE' and new.name = 'Anonim')
     and not private.ruqya_phone_real(new.phone) then
    raise exception 'Qayda: telefon nomre' using errcode = '23514'; end if;
  if (tg_op = 'INSERT' or new.place is distinct from old.place) and coalesce(new.place, '') not in ('ofis','onlayn','unvan') then
    raise exception 'Qayda: yer' using errcode = '23514'; end if;
  if (tg_op = 'INSERT' or new.service is distinct from old.service)
     and coalesce(new.service, '') not in ('Ruqya','Hicama','Kombo','Masaj','Dr.Günel','Psixoloq') then
    raise exception 'Qayda: xidmet' using errcode = '23514'; end if;
  if tg_op = 'INSERT' or new.price is distinct from old.price then
    -- 23.11 late evening: no price in the booking form any more (owner: «qiymət lazım deyil»); a new booking has price 0
    if new.price is null or new.price < 0 then raise exception 'Qayda: qiymet' using errcode = '23514'; end if;
  end if;
  if tg_op = 'INSERT' or new.time::text is distinct from old.time::text or new.duration is distinct from old.duration then
    d := coalesce(new.duration, 90);
    s := split_part(new.time::text, ':', 1)::int * 60 + split_part(new.time::text, ':', 2)::int;
    if d < 30 or d > 180 then raise exception 'Qayda: muddet' using errcode = '23514'; end if;
    if s < 480 or s + d > 1440 then raise exception 'Qayda: saat' using errcode = '23514'; end if;
  end if;
  return new;
end $function$;
