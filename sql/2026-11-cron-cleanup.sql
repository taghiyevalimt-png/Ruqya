-- 29.11.2026 (bug hunt «errors that may come in the future»): pg_cron writes a row to cron.job_run_details for every run of
-- the minute job «ruqya-notify» (1440 a day) and never removes them: 5.5 MB after 5 days, ~400 MB a year — the free plan
-- allows a 500 MB database and turns it read-only above that (no booking could be saved). A daily job keeps 3 days.
-- Rollback: sql/rollback-2026-11-cron-cleanup.sql.
do $$ declare j bigint; begin
  select jobid into j from cron.job where jobname = 'ruqya-cron-cleanup';
  if j is not null then perform cron.unschedule(j); end if;
end $$;
select cron.schedule('ruqya-cron-cleanup', '41 0 * * *',
  $c$delete from cron.job_run_details where end_time < now() - interval '3 days'$c$);
-- the rows already piled up go now
delete from cron.job_run_details where end_time < now() - interval '3 days';
