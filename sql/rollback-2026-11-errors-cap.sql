-- Rollback of sql/2026-11-errors-cap.sql: 100 errors an hour per phone (no day cap), the nightly job cleans only the
-- pg_cron log (as sql/2026-11-cron-cleanup.sql). Errors already removed do not come back.
create or replace function private.ruqya_err_ok()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select (select count(*) from public.app_errors where uid = auth.uid() and at > now() - interval '1 hour') < 100 $function$;
drop index if exists public.app_errors_uid_at;
do $$ declare j bigint; begin
  if to_regclass('cron.job') is null then return; end if;
  select jobid into j from cron.job where jobname = 'ruqya-cron-cleanup';
  if j is not null then perform cron.unschedule(j); end if;
  perform cron.schedule('ruqya-cron-cleanup', '41 0 * * *',
    $c$delete from cron.job_run_details where end_time < now() - interval '3 days'$c$);
end $$;
