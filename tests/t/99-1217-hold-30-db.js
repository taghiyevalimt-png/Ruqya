// 17.12 (owner chose «2»: a long reserve instead of one-letter placeholder bookings, which were counted as sessions):
// sql/2026-12-hold-30.sql — a reserve may stand up to 30 days (was 7), still never later than a day before the session.
// On a copy of the database: before — 20 days refused; dry run; after — 20 and 30 days saved, 32 refused, «a day before
// the session» still holds; the rollback brings the 7-day limit back and leaves the long reserve standing.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U } = require("../dbcopy"), { check } = require("../lib");
async function asKeep(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message }; } }
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54394); let c;
  try {
    c = await build(pg, "hold30");
    const rid = (await c.query("select id from public.readers where name = 'Əli'")).rows[0].id;
    const ins = (d, t, days) => asKeep(c, "agentA", "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration, hold_until) values ('" + rid + "', current_date + " + d + ", '" + t + "', 'Uzun Rezerv', '050 111 22 33', 0, 0, 'hold', 60, now() + interval '" + days + " days') returning id");
    await c.query(SQL("rollback-2026-12-hold-30.sql"));
    let r = await ins(60, "10:00", 20); check(!r.ok && /rezerv/.test(r.error), "before: 20 days refused (" + (r.error || "saved!") + ")");
    await c.query("begin"); await c.query(SQL("2026-12-hold-30.sql")); await c.query("rollback");   // dry run
    await c.query(SQL("2026-12-hold-30.sql"));
    r = await ins(60, "10:00", 20); check(r.ok, "after: a 20-day reserve is saved: " + (r.error || ""));
    r = await ins(60, "12:00", 30); check(r.ok, "a 30-day reserve is saved: " + (r.error || ""));
    r = await ins(60, "14:00", 32); check(!r.ok && /rezerv/.test(r.error), "not more than 31 days: " + (r.error || "saved!"));
    r = await ins(10, "10:00", 14); check(!r.ok && /rezerv/.test(r.error), "still not later than a day before the session: " + (r.error || "saved!"));
    const g = (await c.query("select has_function_privilege('authenticated','public.ruqya_appt_hold()','execute') x")).rows[0].x;
    check(g === false, "the trigger function is not callable by staff");
    await c.query(SQL("rollback-2026-12-hold-30.sql"));
    r = await ins(60, "16:00", 20); check(!r.ok, "rollback: the 7-day limit is back");
    check(+(await c.query("select count(*) n from public.appts where name = 'Uzun Rezerv' and status = 'hold'")).rows[0].n === 2, "rollback: the long reserves stay");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
