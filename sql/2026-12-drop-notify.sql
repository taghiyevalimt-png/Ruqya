-- 08.12.2026 (owner, queue item 14): notifications are removed entirely — web push, the Android check / open line,
-- reminders, «new booking» notices, the evening report. This drops the every-minute job, the trigger on new bookings,
-- every notification function and the notification tables (settings of 1 person, browser subscriptions, Android
-- device tokens, the «already sent» list, the push keys). Bookings and every other table are untouched.
-- Rollback: sql/rollback-2026-12-drop-notify.sql (structure and functions; the push keys are not restored — new ones
-- would have to be made, and the settings and subscriptions are gone).
do $$ begin
  if to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname = 'ruqya-notify';
  end if;
end $$;
drop trigger if exists ruqya_zkick on public.appts;
drop function if exists private.ruqya_appt_kick();
drop function if exists private.ruqya_notify_kick(uuid, uuid, text, boolean);
drop function if exists public.ruqya_notify_due(text);
drop function if exists public.ruqya_notify_poll(uuid);
drop function if exists public.ruqya_notify_get();
drop function if exists public.ruqya_notify_set(integer, boolean, text);
drop function if exists public.ruqya_notify_quiet(text, boolean);
drop function if exists public.ruqya_notify_report(boolean, text);
drop function if exists public.ruqya_notify_device();
drop function if exists public.ruqya_push_sub(text, text, text, text);
drop function if exists public.ruqya_push_unsub(text);
drop function if exists public.ruqya_push_gone(text, text[]);
drop function if exists private.ruqya_notify_text("char", text, date, text, text, integer);
drop function if exists private.ruqya_day_report(text, date);
drop table if exists public.notify_prefs;
drop table if exists public.push_subs;
drop table if exists public.notify_devices;
drop table if exists private.notify_sent;
drop table if exists private.notify_cfg;
