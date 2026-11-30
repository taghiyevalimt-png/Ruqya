// 30.11 (future errors): the phones' error list must not fill the free 500 MB database (sql/2026-11-errors-cap.sql):
// at most 300 errors a day per person (the hourly 100 stays); the rule is in private.ruqya_err_ok (insert policy);
// the nightly cleanup job removes errors older than 90 days (checked where pg_cron exists, i.e. on the live database);
// the rollback brings back the hourly limit alone.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54397); let c;
  try {
    c = await build(pg, "errcap");
    await c.query(SQL(process.env.RED ? "rollback-2026-11-errors-cap.sql" : "2026-11-errors-cap.sql"));   // RED=1: before the fix
    const ins = (m) => "insert into public.app_errors (m, v, tab) values ('" + m + "', '20261130', 'day')";
    // 99 an hour for 3 hours before the last one (296 in the day): still accepted; 4 more this hour → day limit 300
    for (const h of [5, 4, 3]) await c.query("insert into public.app_errors (m, uid, at) select 'loop', $1, now() - interval '" + h + " hours' from generate_series(1, 99)", [U.agentB]);
    // (as() rolls its transaction back, so the counted rows are put in directly)
    let r = await as(c, "agentB", ins("ok 1")); check(r.ok, "297 in the day, 0 this hour: accepted (" + (r.ok ? "ok" : r.error) + ")");
    await c.query("insert into public.app_errors (m, uid) select 'loop', $1 from generate_series(1, 2)", [U.agentB]);
    r = await as(c, "agentB", ins("ok 2")); check(r.ok, "the 300th of the day: accepted (" + (r.ok ? "ok" : r.error) + ")");
    await c.query("insert into public.app_errors (m, uid) values ('loop', $1)", [U.agentB]);
    r = await as(c, "agentB", ins("301")); check(!r.ok, "the 301st error of the day is refused although the hour has only 3");
    r = await as(c, "agentA", ins("başqası")); check(r.ok, "another person still writes: " + (r.ok ? "ok" : r.error));
    // yesterday's errors do not count
    await c.query("update public.app_errors set at = at - interval '1 day' where uid = $1", [U.agentB]);
    r = await as(c, "agentB", ins("sabah")); check(r.ok, "a new day: accepted again (" + (r.ok ? "ok" : r.error) + ")");
    const rt = (await c.query("select has_function_privilege('anon','private.ruqya_err_ok()','execute') a")).rows[0];
    check(!rt.a, "nobody without a sign-in calls the rule");
    if (!process.env.RED) {
      await c.query(SQL("rollback-2026-11-errors-cap.sql"));
      await c.query("insert into public.app_errors (m, uid) select 'loop', $1 from generate_series(1, 300)", [U.agentA]);
      await c.query("update public.app_errors set at = now() - interval '2 hours' where uid = $1", [U.agentA]);
      r = await as(c, "agentA", ins("geri")); check(r.ok, "after the rollback only the hourly limit: " + (r.ok ? "ok" : r.error));
    }
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
