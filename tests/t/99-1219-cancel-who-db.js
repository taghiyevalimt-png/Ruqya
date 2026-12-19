// 19.12 (owner 21:35): «Ləğv etdi: (имя и дата)» on every cancelled booking — database part (sql/2026-12-19-cancel-who.sql)
// on the copy database:
//  - old cancellations get who/when from audit_log (the change into the current status);
//  - from then on the server stamps it: the person and the time when the status becomes «cancel» / «noshow»; it stays
//    while the booking stays cancelled (a ✅ mark by another agent does not change it); cleared when taken back;
//  - the phone cannot write these columns itself; every app user can read them;
//  - the rollback removes them.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, upTo, as, U } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const A1 = "c0000000-0000-4000-8000-000000000001";   // agentB's booking (dbcopy seed)
module.exports = async () => {
  const pg = await start(54391); let c;
  try {
    c = await build(pg, "cancelwho", { after: upTo("2026-12-18-escalation.sql") });
    // a cancellation made before the migration, by agentB (committed, as the app does it)
    await c.query("begin"); await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.agentB, role: "authenticated", aud: "authenticated" })]);
    await c.query("update public.appts set status = 'cancel' where id = $1", [A1]); await c.query("commit");
    await c.query(SQL("2026-12-19-cancel-who.sql"));
    let row = (await c.query("select status, cancelled_by, cancelled_at from public.appts where id = $1", [A1])).rows[0];
    check(row.cancelled_by === U.agentB && row.cancelled_at, "an old cancellation is filled from the log: " + JSON.stringify(row));
    const n = (await c.query("select count(*)::int n from public.appts where status not in ('cancel','noshow') and cancelled_at is not null")).rows[0].n;
    check(n === 0, "nothing else is filled: " + n);
    // every user reads them
    let r = await as(c, "agentA", "select cancelled_by, cancelled_at from public.appts where id = '" + A1 + "'");
    check(r.ok && r.rows.length === 1 && r.rows[0].cancelled_by === U.agentB, "another agent reads who cancelled: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    r = await as(c, "spec", "select cancelled_by from public.appts limit 1"); check(r.ok, "a specialist reads the column: " + (r.ok ? "ok" : r.error));
    // a new cancellation: the server's person and time, whatever the phone sends
    const C3 = "c0000000-0000-4000-8000-000000000003";   // agentA's
    r = await as(c, "agentA", "update public.appts set status = 'cancel', cancelled_by = '" + U.owner + "', cancelled_at = '2020-01-01' where id = '" + C3 + "' returning cancelled_by, cancelled_at, now() as t");
    check(r.ok && r.rows[0].cancelled_by === U.agentA && +r.rows[0].cancelled_at === +r.rows[0].t, "stamped by the server, not by the phone: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    r = await as(c, "agentA", "update public.appts set status = 'noshow' where id = '" + C3 + "' returning cancelled_by");
    check(r.ok && r.rows[0].cancelled_by === U.agentA, "«Gəlmədi» is stamped too: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    // while it stays cancelled: unchanged (a ✅ by another agent, a forged value)
    r = await as(c, "agentA", "update public.appts set follow = 1 where id = '" + A1 + "' returning cancelled_by, cancelled_at");
    check(r.ok && r.rows.length === 1 && r.rows[0].cancelled_by === U.agentB && +r.rows[0].cancelled_at === +row.cancelled_at, "a ✅ by another agent keeps who cancelled: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    r = await as(c, "agentB", "update public.appts set cancelled_by = '" + U.agentA + "', cancelled_at = now() - interval '9 days' where id = '" + A1 + "' returning cancelled_by, cancelled_at");
    check(r.ok && r.rows[0].cancelled_by === U.agentB && +r.rows[0].cancelled_at === +row.cancelled_at, "cannot be rewritten by the phone: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    // taken back: cleared
    r = await as(c, "agentB", "update public.appts set status = 'wait' where id = '" + A1 + "' returning cancelled_by, cancelled_at");
    check(r.ok && r.rows[0].cancelled_by === null && r.rows[0].cancelled_at === null, "taken back: cleared: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    // a new booking cannot carry a forged stamp
    r = await as(c, "agentA", "insert into public.appts (reader_id, date, time, duration, name, phone, price, share, status, note, cancelled_by, cancelled_at) select reader_id, current_date + 9, '15:00', 90, 'Yeni', '050 000 00 99', 0, 0, 'wait', '', '" + U.owner + "', now() from public.appts where id = '" + A1 + "' returning cancelled_by, cancelled_at");
    check(r.ok && r.rows[0].cancelled_by === null && r.rows[0].cancelled_at === null, "a new booking: empty: " + (r.ok ? JSON.stringify(r.rows) : r.error));
    // the rollback
    await c.query(SQL("rollback-2026-12-19-cancel-who.sql"));
    const cols = (await c.query("select count(*)::int n from information_schema.columns where table_name = 'appts' and column_name like 'cancelled_%'")).rows[0].n;
    const tg = (await c.query("select count(*)::int n from pg_trigger where tgname = 'ruqya_cancel_mark'")).rows[0].n;
    check(cols === 0 && tg === 0, "rollback: columns and trigger gone: " + cols + "/" + tg);
    r = await as(c, "agentB", "update public.appts set status = 'cancel' where id = '" + A1 + "'"); check(r.ok, "the app still cancels after the rollback: " + (r.ok ? "ok" : r.error));
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
