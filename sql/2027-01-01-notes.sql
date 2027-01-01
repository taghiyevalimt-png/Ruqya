-- 01.01.2027 (owner): «Qeydlər» — every specialist keeps folders with text notes (ayahs, duas) of his own.
-- public.note_folders, public.notes: a row is read, written, changed and deleted only by its owner, and only while his role is «specialist»;
-- admins and agents see nothing in the app and through the API. Text only: pictures and sound have no place here, emoji are refused by the
-- database too (the Quran marks, ۞ and ۩ among them, are allowed). Not in the change journal (the admins read it) and not in realtime.
-- The notes of a deleted account (auth.users) go with it; an account that only loses the role keeps them, unseen, until it is a
-- specialist again.
-- Limits: 100 folders and 1000 notes a person, 20 000 characters a note, 1 500 000 altogether.
-- Changes no existing table or row. Safe to run again. Rollback: sql/rollback-2027-01-01-notes.sql (deletes the notes!).
-- Check: tests/t/99-20270101-notes-db.js
create table if not exists public.note_folders (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- at least one sign that can be seen; the spaces around count too (btrim let megabytes of them through)
  constraint note_folders_name_len check (length(name) <= 60 and name ~ '[^\s\u00A0\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u2064\u3000\uFEFF]'),
  constraint note_folders_owner_id_u unique (owner, id)
);
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  folder_id  uuid not null,
  title      text not null,
  body       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_title_len check (length(title) <= 120 and title ~ '[^\s\u00A0\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u2064\u3000\uFEFF]'),
  constraint notes_body_len check (length(body) <= 20000),
  -- a note stands only in a folder of the same person
  constraint notes_folder_fk foreign key (owner, folder_id) references public.note_folders (owner, id) on delete cascade
);
create index if not exists notes_owner_folder_i on public.notes (owner, folder_id);

create or replace function private.ruqya_is_spec() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where id = auth.uid() and role = 'specialist') $$;
revoke all on function private.ruqya_is_spec() from public, anon;
grant execute on function private.ruqya_is_spec() to authenticated, service_role;

-- the server's own columns, text only, the limits
create or replace function public.ruqya_note_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t text; n int; c bigint;
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.owner := auth.uid(); end if;
    new.created_at := now();
  else
    new.id := old.id; new.owner := old.owner; new.created_at := old.created_at;
    -- the app saves only over the version it has read (updated_at): every change gets a later time, whatever the clock does
    new.updated_at := greatest(new.updated_at, old.updated_at + interval '1 microsecond');
  end if;
  if tg_table_name = 'notes' then t := new.title || ' ' || new.body; else t := new.name; end if;
  if t ~ '[\U0001F000-\U0001FFFF\U000E0000-\U000E007F\u2600-\u27BF\u2B00-\u2BFF\u231A\u231B\u2328\u23CF\u23E9-\u23FA\u25B6\u25C0\u25FB-\u25FE\u3030\u303D\u3297\u3299\u20E3\uFE0F\uFFFC]' then
    raise exception 'Qeyd: yalniz metn' using errcode = '23514'; end if;
  -- a name of signs nobody can see (the same list as NT_INV in index.html)
  if tg_table_name = 'notes' then t := new.title; else t := new.name; end if;
  if t !~ '[^\u0009-\u000D\u0020\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0]' then
    raise exception 'Qeyd: ad bosdur' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(hashtext('notes'), hashtext(new.owner::text));
  if tg_table_name = 'note_folders' then
    if tg_op = 'INSERT' then
      select count(*) into n from public.note_folders where owner = new.owner;
      if n >= 100 then raise exception 'Qeyd: qovluq coxdur' using errcode = '54000'; end if;
    end if;
  else
    select count(*), coalesce(sum(length(body)), 0) into n, c from public.notes where owner = new.owner and id <> new.id;
    if n >= 1000 or c + length(new.body) > 1500000 then raise exception 'Qeyd: yer doludur' using errcode = '54000'; end if;
  end if;
  return new;
end $$;
revoke all on function public.ruqya_note_rules() from public, anon, authenticated;
drop trigger if exists ruqya_note_rules on public.note_folders;
create trigger ruqya_note_rules before insert or update on public.note_folders for each row execute function public.ruqya_note_rules();
drop trigger if exists ruqya_note_rules on public.notes;
create trigger ruqya_note_rules before insert or update on public.notes for each row execute function public.ruqya_note_rules();

do $do$
declare t text;
begin
  foreach t in array array['note_folders', 'notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists ruqya_no_anonymous on public.%I', t);
    execute format($p$create policy ruqya_no_anonymous on public.%I as restrictive for all to authenticated
      using (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
      with check (coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)$p$, t);
    execute format('drop policy if exists ruqya_notes_own on public.%I', t);
    execute format($p$create policy ruqya_notes_own on public.%I for all to authenticated
      using (owner = (select auth.uid()) and (select private.ruqya_is_spec()))
      with check (owner = (select auth.uid()) and (select private.ruqya_is_spec()))$p$, t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, delete on public.%I to authenticated', t);
  end loop;
end $do$;
grant insert (id, name), update (name) on public.note_folders to authenticated;
grant insert (id, folder_id, title, body), update (folder_id, title, body) on public.notes to authenticated;
