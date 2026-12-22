// 11.12 (owner): «Rezerv» on a copy of the database (sql/2026-12-hold.sql). Checked: an agent puts a reserve with a
// due time; it takes the time (another booking there is refused) while it lasts; a reserve due too late (less than a day
// before the session, more than 8 days ahead) is refused; booked_at is the server's — set only when the reserve becomes
// a booking; a booking cannot be turned into a reserve; a run-out reserve takes nothing and cannot become a booking over
// someone booked meanwhile; a «Gəlmədi» frees its time (09.12 rule, now on the server too); reserves are no visits
// (VIP / patients' history); the rollback turns standing reserves into cancelled rows and refuses 'hold' again.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, upTo, as, U } = require("../dbcopy"), { check } = require("../lib");
// as() of dbcopy rolls back; here the rows must stay
async function asKeep(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows, rowCount: r.rowCount };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message, code: e.code }; } }
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54393); let c;
  try {
    c = await build(pg, "hold", { after: upTo("2026-12-22-anonymize-typed-over.sql") });   // its rollback is rehearsed below: not with the newer ruqya_patient_marks (22.12, + cx) on top
    const rid = (await c.query("select id from public.readers where name = 'Əli'")).rows[0].id;
    const day = (n) => (n >= 0 ? "current_date + " + n : "current_date - " + -n);
    const ins = (who, st, d, t, extra) => asKeep(c, who, "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration" + (extra ? ", hold_until" : "") + ") values ('" + rid + "', " + day(d) + ", '" + t + "', 'Rezerv Test', '050 111 22 33', 0, 0, '" + st + "', 60" + (extra ? ", " + extra : "") + ") returning id, booked_at");
    // before: no 'hold'
    await c.query(SQL("rollback-2026-12-hold.sql"));
    let r = await ins("agentA", "hold", 10, "12:00", null); check(!r.ok, "before: no reserves (" + (r.error || "") + ")");
    await c.query("begin"); await c.query(SQL("2026-12-hold.sql")); await c.query("rollback");   // dry run
    await c.query(SQL("2026-12-hold.sql"));
    r = await ins("agentA", "hold", 10, "12:00", "now() + interval '3 days'"); check(r.ok && r.rows[0].booked_at === null, "an agent puts a reserve for 3 days: " + (r.error || ""));
    const hid = r.ok ? r.rows[0].id : null;
    r = await ins("agentB", "wait", 10, "12:30", null); check(!r.ok && /tutulub/.test(r.error), "the reserved time is taken: " + (r.error || "saved!"));
    r = await ins("agentA", "hold", 2, "10:00", "now() + interval '3 days'"); check(!r.ok && /rezerv/.test(r.error), "not due later than a day before the session: " + (r.error || "saved!"));
    r = await ins("agentA", "hold", 20, "10:00", "now() + interval '9 days'"); check(!r.ok && /rezerv/.test(r.error), "not more than 8 days: " + (r.error || "saved!"));
    r = await ins("agentA", "hold", 20, "10:00", "now() - interval '1 minute'"); check(!r.ok, "not already over");
    r = await ins("agentA", "hold", 20, "10:00", null); check(!r.ok, "a reserve needs its due time");
    // «Rezervi ləğv et»: hold_until moved to now — the time is free at once, the row stays a reserve
    r = await ins("agentA", "hold", 11, "09:00", "now() + interval '2 days'"); const rel = r.ok ? r.rows[0].id : null;
    r = await asKeep(c, "agentA", "update public.appts set hold_until = now() where id = '" + rel + "' returning status"); check(r.ok && r.rows[0].status === "hold", "a reserve is given back (hold_until = now): " + (r.error || ""));
    r = await ins("agentB", "wait", 11, "09:00", null); check(r.ok, "its time is free at once: " + (r.error || ""));
    r = await asKeep(c, "agentA", "update public.appts set hold_until = now() + interval '1 day' where id = '" + rel + "'"); check(!r.ok, "and it cannot take the time back over the new booking");
    // booked_at cannot be written by the app
    r = await asKeep(c, "agentA", "update public.appts set booked_at = now() - interval '5 days' where id = '" + hid + "' returning booked_at"); check(r.ok && r.rows[0].booked_at === null, "booked_at is not the app's to set");
    // becoming a booking: booked_at stamped, created_at kept
    r = await asKeep(c, "agentA", "update public.appts set status = 'wait' where id = '" + hid + "' returning booked_at, created_at"); check(r.ok && r.rows[0].booked_at !== null, "«Qəbula çevir»: booked_at stamped: " + (r.error || ""));
    r = await asKeep(c, "agentA", "update public.appts set status = 'hold', hold_until = now() + interval '1 day' where id = '" + hid + "'"); check(!r.ok, "a booking cannot become a reserve");
    // a reserve that ran out takes nothing; it cannot become a booking over one booked meanwhile
    await c.query("alter table public.appts disable trigger ruqya_appt_hold");
    const old = (await c.query("insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration, hold_until, created_by) values ($1, current_date + 12, '15:00', 'Bitmiş Rezerv', '050', 0, 0, 'hold', 60, now() - interval '1 hour', $2) returning id", [rid, U.agentA])).rows[0].id;
    await c.query("alter table public.appts enable trigger ruqya_appt_hold");
    r = await ins("agentB", "wait", 12, "15:00", null); check(r.ok, "a run-out reserve takes nothing: " + (r.error || ""));
    r = await asKeep(c, "agentA", "update public.appts set status = 'wait' where id = '" + old + "'"); check(!r.ok && /tutulub/.test(r.error), "and cannot become a booking over it: " + (r.error || "saved!"));
    // «Gəlmədi» frees its time
    const ns = (await c.query("insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration, created_by) values ($1, current_date + 13, '11:00', 'Gəlmədi', '050', 0, 0, 'noshow', 60, $2) returning id", [rid, U.agentA])).rows[0].id;
    r = await ins("agentB", "wait", 13, "11:00", null); check(r.ok, "a «Gəlmədi» frees its time: " + (r.error || ""));
    // no visits
    await c.query("alter table public.appts disable trigger ruqya_appt_hold");
    for (let i = 1; i <= 6; i++) await c.query("insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration, hold_until, created_by) values ($1, current_date - $2::int, '09:00', 'Yalnız Rezerv', '055 999 00 11', 0, 0, 'hold', 60, now() - interval '1 day', $3)", [rid, i * 2, U.agentA]);
    await c.query("alter table public.appts enable trigger ruqya_appt_hold");
    r = await as(c, "agentB", "select k, vip from public.ruqya_patient_marks(5)"); check(r.ok && !r.rows.some((x) => x.vip && /yalniz|yalnız/i.test(x.k)), "six run-out reserves make nobody VIP");
    r = await as(c, "owner", "select name from public.ruqya_hist_patients_page(current_date + 1, current_date - 100, '', 1000)"); check(r.ok && !r.rows.some((x) => x.name === "Yalnız Rezerv"), "patients' history: no reserves");
    // rollback
    await c.query(SQL("rollback-2026-12-hold.sql"));
    r = await c.query("select count(*)::int n from public.appts where name in ('Yalnız Rezerv','Bitmiş Rezerv') and status = 'cancel'"); check(r.rows[0].n === 7, "the rollback keeps the reserves as cancelled rows: " + r.rows[0].n);
    r = await ins("agentA", "hold", 10, "16:00", null); check(!r.ok, "after the rollback: refused again");
    await c.query(SQL("2026-12-hold.sql"));
    void ns;
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
