// 28.11 (sql/2026-11-hist-lastok.sql, applied with the owner's yes): ruqya_hist_patients_page also returns «lastok» — the
// last day of a visit that took place — so «Qayıtmayanlar» shows the real last visit when a later booking was cancelled.
// The rights stay: a specialist gets only his column's patients, a person without a role nothing, no sign-in: refused;
// the function stays SECURITY INVOKER; the rollback gives back the old function.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, R } = require("../dbcopy"), { check } = require("../lib");
module.exports = async () => {
  const pg = await start(54384); let c;
  try {
    c = await build(pg, "lastok");
    const ins = "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, created_by) values (gen_random_uuid(), $1, current_date + $2::int, '10:00', 90, $3, $4, 130, 0, $5, '', $6)";
    await c.query(ins, [R.ali, -120, "Lastok Bir", "0507770001", "wait", U.agentA]);
    await c.query(ins, [R.ali, -95, "Lastok Bir", "0507770001", "cancel", U.agentA]);     // booked again later, cancelled
    await c.query(ins, [R.ilkin, -130, "Lastok İki", "0507770002", "wait", U.agentA]);     // another column
    const q = "select name, n, cancel, last::text, lastok::text from public.ruqya_hist_patients_page(current_date - 60, current_date - 731, '', 1000) where name like 'Lastok%' order by name";
    let r = await as(c, "owner", q);
    check(r.ok && r.rows.length === 2, "the admin gets both patients: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    const one = r.ok && r.rows.find((x) => x.name === "Lastok Bir");
    r = await c.query("select (current_date - 120)::text a, (current_date - 95)::text b"); const d120 = r.rows[0].a, d95 = r.rows[0].b;
    check(one && one.last === d95 && one.lastok === d120 && one.n === 1 && one.cancel === 1, "last = the cancelled day, lastok = the real visit: " + JSON.stringify(one));
    r = await as(c, "spec", q); check(r.ok && r.rows.length === 1 && r.rows[0].name === "Lastok Bir", "a specialist: only his column: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    r = await as(c, "pending", q); check(!r.ok || r.rows.length === 0, "a person without a role: nothing");
    r = await as(c, "anon", q); check(!r.ok || r.rows.length === 0, "no sign-in: nothing");
    r = await c.query("select prosecdef, proacl::text acl from pg_proc where proname = 'ruqya_hist_patients_page'");
    check(r.rows.length === 1 && r.rows[0].prosecdef === false && !/anon=|=X\/postgres,=X|^\{=X/.test(r.rows[0].acl) && /authenticated=X/.test(r.rows[0].acl), "SECURITY INVOKER, signed-in users only: " + JSON.stringify(r.rows));
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "rollback-2026-11-hist-lastok.sql"), "utf8"));
    r = await as(c, "owner", "select * from public.ruqya_hist_patients_page(current_date - 60, current_date - 731, '', 1000) limit 1");
    check(r.ok && r.rows.length && !("lastok" in r.rows[0]), "rollback: the old function, without lastok");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
