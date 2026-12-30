-- Rollback of sql/2026-12-30-brk-grants.sql: admins and all sales agents change every break again, a specialist his own.
alter policy ruqya_breaks_insert on public.breaks
  with check ((reader_id is not null and reader_id in (select private.ruqya_my_readers())) or (select private.ruqya_can_breaks()));
alter policy ruqya_breaks_update on public.breaks
  using ((reader_id is not null and reader_id in (select private.ruqya_my_readers())) or (select private.ruqya_can_breaks()))
  with check ((reader_id is not null and reader_id in (select private.ruqya_my_readers())) or (select private.ruqya_can_breaks()));
alter policy ruqya_breaks_delete on public.breaks
  using ((reader_id is not null and reader_id in (select private.ruqya_my_readers())) or (select private.ruqya_can_breaks()));
drop function if exists private.ruqya_brk_all();
drop function if exists private.ruqya_brk_readers();
delete from public.app_settings where id = 'brk_grants';
alter table public.app_settings drop constraint if exists app_settings_id_check;
alter table public.app_settings add constraint app_settings_id_check check (id in ('presets', 'reg_hide', 'edit_grants', 'work', 'svc_ban'));
