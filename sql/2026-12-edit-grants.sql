-- 05.12.2026 (owner): «В настройках сделай так, чтобы дать определенным специалистам и агентам менять сеансы, которые
-- записали определенные специалисты и агенты. Чтобы прям выбрать кто у кого может изменить».
-- Who may change whose sessions is kept in app_settings, row «edit_grants»: {"g": {"<editor id>": ["<author id>", …]}}.
-- Admins write it (Ayarlar → İşçilər → «Kim kimin seansını dəyişə bilər»), everyone with a role reads it.
-- The guard ruqya_appt_owner() lets a granted editor CHANGE (time, specialist, service, note, cancel …) a session written by
-- one of «his» authors; DELETING stays with the author and admins. The editor still sees only what RLS lets him see.
-- Rollback: sql/rollback-2026-12-edit-grants.sql.
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants'));

create or replace function public.ruqya_appt_owner() returns trigger
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if tg_op = 'UPDATE' and coalesce(new.follow, 0) is distinct from coalesce(old.follow, 0)
     and old.status not in ('cancel','noshow') and new.status not in ('cancel','noshow') then
    raise exception 'Xatirlatma yalniz legv olunana' using errcode = '42501';
  end if;
  if me is null or private.ruqya_is_admin() or old.created_by is not distinct from me then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Yalniz yazan ve admin silir' using errcode = '42501';
  end if;
  -- 05.12: a change allowed by the admin (row «edit_grants»); the editor must still have a role
  if old.created_by is not null and private.ruqya_has_role() and exists (
       select 1 from public.app_settings s
       where s.id = 'edit_grants'
         and jsonb_typeof(s.value -> 'g' -> (me::text)) = 'array'
         and (s.value -> 'g' -> (me::text)) ? (old.created_by::text)) then
    return new;
  end if;
  if (to_jsonb(new) - array['confirmed','follow','settled','updated_at','created_by','created_at'])
     is distinct from (to_jsonb(old) - array['confirmed','follow','settled','updated_at','created_by','created_at']) then
    raise exception 'Yalniz yazan ve admin deyisir' using errcode = '42501';
  end if;
  if new.confirmed is distinct from old.confirmed
     and (old.status in ('cancel','noshow') or old.date < (now() at time zone 'Asia/Baku')::date - 1) then
    raise exception 'Bu qebulu tesdiqlemek olmur' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.ruqya_appt_owner() from public, anon, authenticated;
