-- Rollback of sql/2026-11-cron-cleanup.sql: the daily cleanup job is removed (the rows already deleted do not come back;
-- they were only the log of the minute job's runs).
do $$ declare j bigint; begin
  select jobid into j from cron.job where jobname = 'ruqya-cron-cleanup';
  if j is not null then perform cron.unschedule(j); end if;
end $$;
