-- 30.11.2026 (bug hunt «errors that may come in the future»): the phones' error list (public.app_errors) was never
-- emptied, and each phone may send up to 100 errors an hour. One release with an error that repeats on every redraw
-- (the minute tick) would add ~60 rows an hour per phone — with 18 phones ~25 000 rows (~15 MB) a day, and the free
-- plan's 500 MB database turns read-only when full (no booking could be saved). Now:
--  * a phone may send at most 300 errors a day (and still 100 an hour) — the first ones say all there is to say;
--  * the nightly job «ruqya-cron-cleanup» also removes errors older than 90 days (admins see the last 50 anyway).
-- Rights stay as they are. Rollback: sql/rollback-2026-11-errors-cap.sql.
create or replace function private.ruqya_err_ok()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select (select count(*) from public.app_errors where uid = auth.uid() and at > now() - interval '1 hour') < 100
     and (select count(*) from public.app_errors where uid = auth.uid() and at > now() - interval '1 day') < 300 $function$;
create index if not exists app_errors_uid_at on public.app_errors (uid, at);

do $$ declare j bigint; begin
  if to_regclass('cron.job') is null then return; end if;   -- a copy without pg_cron (tests)
  select jobid into j from cron.job where jobname = 'ruqya-cron-cleanup';
  if j is not null then perform cron.unschedule(j); end if;
  perform cron.schedule('ruqya-cron-cleanup', '41 0 * * *',
    $c$delete from cron.job_run_details where end_time < now() - interval '3 days'; delete from public.app_errors where at < now() - interval '90 days'$c$);
end $$;
