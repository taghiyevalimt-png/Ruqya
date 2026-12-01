-- 01.12.2026 (bug hunt, «errors that may come»): a specialist's account is linked to his calendar column by the name
-- (lower(btrim(name)) on both sides). The account's name is tidied by the database (ruqya_staff_guard: NFC, any run of
-- spaces — also no-break and invisible ones — becomes one space, ends trimmed), the column's name was not. A column
-- typed «Əli  Həsənov» (two spaces, or a no-break space from a pasted text) and then chosen for a specialist in
-- «İşçilər» gave an account «Əli Həsənov»: the link was broken from the first minute — he saw none of his sessions.
-- Now the column's name is tidied the same way. Today every column's name is tidy already (nothing changes).
-- Rollback: sql/rollback-2026-12-reader-name.sql.
create or replace function public.ruqya_reader_name()
returns trigger language plpgsql set search_path to 'public' as $function$
begin
  if new.name is not null and (tg_op = 'INSERT' or new.name is distinct from old.name) then
    new.name := btrim(regexp_replace(normalize(new.name, NFC), '[[:space:]  ᠎ -‏ -  -⁤　﻿]+', ' ', 'g'));
    if new.name = '' then raise exception 'Adi yazin' using errcode = '23514'; end if;
  end if;
  return new;
end $function$;
revoke all on function public.ruqya_reader_name() from public, anon, authenticated;
drop trigger if exists ruqya_reader_name on public.readers;
create trigger ruqya_reader_name before insert or update of name on public.readers
  for each row execute function public.ruqya_reader_name();
