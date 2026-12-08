// 08.12 (owner, queue item 14): notifications removed entirely — sql/2026-12-drop-notify.sql on the copy database:
// no notification table, function, trigger or job is left; bookings are written as before (no trigger on insert), the
// other tables and functions are untouched and still work; the rollback brings every definition back exactly (and a
// second drop after it works too).
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, R, upTo } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const OBJ = `select coalesce(json_agg(x order by x), '[]') j from (
  select 'f:' || p.oid::regprocedure::text || ':' || md5(pg_get_functiondef(p.oid)) x from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public','private') and (p.proname ~ '^ruqya_(notify|push)' or p.proname in ('ruqya_appt_kick','ruqya_day_report'))
  union all select 't:' || table_schema || '.' || table_name from information_schema.tables where table_name in ('notify_prefs','push_subs','notify_devices','notify_sent','notify_cfg')
  union all select 'g:' || tgname from pg_trigger where tgname = 'ruqya_zkick') z`;
const REST = `select coalesce(json_agg(x order by x), '[]') j from (
  select 'f:' || p.oid::regprocedure::text || ':' || md5(pg_get_functiondef(p.oid)) x from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public','private') and not (p.proname ~ '^ruqya_(notify|push)' or p.proname in ('ruqya_appt_kick','ruqya_day_report'))
  union all select 't:' || table_schema || '.' || table_name from information_schema.tables where table_schema in ('public','private') and table_name not in ('notify_prefs','push_subs','notify_devices','notify_sent','notify_cfg')
  union all select 'p:' || tablename || '.' || policyname || ':' || md5(coalesce(qual,'') || coalesce(with_check,'')) from pg_policies where schemaname = 'public' and tablename not in ('notify_prefs','push_subs','notify_devices')
  union all select 'g:' || tgrelid::regclass::text || '.' || tgname from pg_trigger where not tgisinternal and tgname <> 'ruqya_zkick') z`;
module.exports = async () => {
  const pg = await start(54400); let c;
  try {
    c = await build(pg, "dropntf", { after: upTo("2026-12-report-no-kassa.sql") });   /* 08.12: the copy before the notifications were dropped */
    const before = (await c.query(OBJ)).rows[0].j, rest0 = (await c.query(REST)).rows[0].j;
    check(before.length === 20, "the copy has the 14 functions, 5 tables and the trigger: " + before.length);
    await c.query("insert into public.notify_prefs (user_id, on_new) values ($1, true)", [U.spec]);
    if (!process.env.RED) await c.query(SQL("2026-12-drop-notify.sql"));
    check((await c.query(OBJ)).rows[0].j.length === 0, "nothing of the notifications is left: " + JSON.stringify((await c.query(OBJ)).rows[0].j));
    const rest1 = (await c.query(REST)).rows[0].j;
    check(JSON.stringify(rest1) === JSON.stringify(rest0), "every other table, function, policy and trigger is unchanged: gone " + JSON.stringify(rest0.filter((x) => !rest1.includes(x))) + " new " + JSON.stringify(rest1.filter((x) => !rest0.includes(x))));
    // a booking by an agent (as PostgREST would) still works, the marks still work
    const id = (await as(c, "agentA", `insert into public.appts (reader_id, date, time, duration, name, phone, price, share, status, note)
      values ($1, (now() at time zone 'Asia/Baku')::date + 1, '15:00', 60, 'Bildirişsiz', '050 111 22 33', 0, 0, 'wait', '') returning id`, [R.ali])).rows[0];
    check(id && id.id, "a booking is written: " + JSON.stringify(id));
    const mk = await as(c, "owner", "select count(*)::int n from public.ruqya_patient_marks(5)");
    check(mk.rows[0].n >= 0, "patient marks still work");
    const fns = (await c.query("select count(*)::int n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('ruqya_notify_poll','ruqya_notify_device')")).rows[0].n;
    check(fns === 0, "the Android check functions (old APKs ask for them) are gone: " + fns);
    if (!process.env.RED) {
      await c.query(SQL("rollback-2026-12-drop-notify.sql"));
      check(JSON.stringify((await c.query(OBJ)).rows[0].j) === JSON.stringify(before), "the rollback brings every definition back exactly");
      const rt = (await c.query(`select has_function_privilege('anon','public.ruqya_notify_poll(uuid)','execute') a, has_function_privilege('anon','public.ruqya_notify_get()','execute') b,
        has_table_privilege('authenticated','public.notify_prefs','select') c2, has_table_privilege('authenticated','public.notify_prefs','insert') d`)).rows[0];
      check(rt.a && !rt.b && rt.c2 && !rt.d, "and the rights as before: " + JSON.stringify(rt));
      await c.query(SQL("2026-12-drop-notify.sql"));
      check((await c.query(OBJ)).rows[0].j.length === 0, "a second drop after the rollback works");
    }
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
