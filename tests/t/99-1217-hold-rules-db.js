// 17.12 (seven-way bug hunt, database reviewer): sql/2026-12-17-hold-rules.sql on a copy of the database.
// 1) ruqya_patient_links: a reserve is no visit (the Patients filter by agent listed a patient for an agent who only put
//    a reserve); 2) a journal restore keeps booked_at (the «Yazdı» day of a reserve turned into a booking); a staff
//    request still cannot set it; 3) a reserve cannot be set to «Ləğv»/«Gəlmədi». Dry run, apply, rollback.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U } = require("../dbcopy"), { check } = require("../lib");
async function asKeep(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message }; } }
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54395); let c;
  try {
    c = await build(pg, "hrules");
    const rid = (await c.query("select id from public.readers where name = 'Əli'")).rows[0].id;
    await c.query(SQL("rollback-2026-12-17-hold-rules.sql"));
    const mk = async (who, name, phone, st, d, t, hu) => (await asKeep(c, who, "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration" + (hu ? ", hold_until" : "") + ") values ('" + rid + "', current_date + " + d + ", '" + t + "', '" + name + "', '" + phone + "', 0, 0, '" + st + "', 60" + (hu ? ", now() + interval '" + hu + "'" : "") + ") returning id"));
    const links = async (phone) => { const r = await asKeep(c, "owner", "select bys from public.ruqya_patient_links(current_date - 400) where k = (select public.ruqya_pkey('" + phone + "', 'Link Test'))"); if (!r.ok) console.log("links:", r.error); return r.ok && r.rows[0] ? r.rows[0].bys : []; };
    await mk("agentA", "Link Test", "050 777 66 55", "wait", -3, "10:00");
    await mk("agentB", "Link Test", "050 777 66 55", "hold", 10, "10:00", "3 days");
    check((await links("050 777 66 55")).length === 2, "before: the reserve's agent is in the links (the defect)");
    await c.query("begin"); await c.query(SQL("2026-12-17-hold-rules.sql")); await c.query("rollback");   // dry run
    await c.query(SQL("2026-12-17-hold-rules.sql"));
    const b = await links("050 777 66 55");
    check(b && b.length === 1 && b[0] === U.agentA, "1) a reserve is no visit in ruqya_patient_links: " + JSON.stringify(b));
    // 2) restore keeps booked_at
    const r1 = await mk("agentA", "Restore Test", "050 777 66 44", "hold", 15, "12:00", "3 days");
    const id = r1.rows[0].id;
    await c.query("update public.appts set created_at = now() - interval '5 days' where id = $1", [id]);
    check((await asKeep(c, "agentA", "update public.appts set status = 'wait' where id = '" + id + "'")).ok, "(the reserve becomes a booking)");
    const bk = (await c.query("select booked_at from public.appts where id = $1", [id])).rows[0].booked_at;
    check(bk, "(booked_at stamped)");
    check((await asKeep(c, "agentA", "delete from public.appts where id = '" + id + "'")).ok, "(deleted)");
    const aid = (await c.query("select id from public.audit_log where row_id = $1 and op = 'DELETE' order by id desc limit 1", [id])).rows[0].id;
    const rs = await asKeep(c, "owner", "select public.ruqya_restore(" + aid + ")");
    check(rs.ok, "the owner restores it: " + (rs.error || ""));
    const after = (await c.query("select booked_at from public.appts where id = $1", [id])).rows[0];
    check(after && after.booked_at && +after.booked_at === +bk, "2) the restored booking keeps its booked_at: " + JSON.stringify(after));
    const f = await asKeep(c, "agentA", "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration, booked_at) values ('" + rid + "', current_date + 20, '15:00', 'Forge', '050 234 56 78', 0, 0, 'wait', 60, now() - interval '9 days') returning booked_at");
    check(f.ok && f.rows[0].booked_at === null, "a staff insert still cannot set booked_at");
    // 3) reserve → cancel refused
    const r3 = await mk("agentA", "Cancel Test", "050 777 66 33", "hold", 12, "16:00", "3 days");
    const cx = await asKeep(c, "agentA", "update public.appts set status = 'cancel' where id = '" + r3.rows[0].id + "'");
    check(!cx.ok && /rezerv/.test(cx.error), "3) a reserve cannot become «Ləğv»: " + (cx.error || "saved!"));
    // rollback
    await c.query(SQL("rollback-2026-12-17-hold-rules.sql"));
    check((await links("050 777 66 55")).length === 2, "rollback: the previous definitions are back");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
