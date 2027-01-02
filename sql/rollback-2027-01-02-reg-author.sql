-- Rollback of sql/2027-01-02-reg-author.sql. Registrations of accounts already deleted lose their author again.
update public.registrations r set created_by = null
 where created_by is not null and not exists (select 1 from auth.users u where u.id = r.created_by);
alter table public.registrations drop constraint if exists registrations_created_by_fkey;
alter table public.registrations add constraint registrations_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;
