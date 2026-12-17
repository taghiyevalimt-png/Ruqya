// 18.12 (round 4, database audit): sql/2026-12-18-db-audit.sql on a copy of the database, with two connections = two
// phones at once.
// 1) an update the row already has (both phones turn the same reserve into a booking / confirm it) returns its row
//    (before: no row → the app said «this record is gone or you may not change it» and put its screen back); it
//    changes nothing: updated_at stays, no journal line; a real change still stamps updated_at and is journalled;
// 2) two admins restore the same deleted booking at once: the second hears «Artiq berpa olunub»;
// 3) guard: two phones booking overlapping times of one specialist at once — exactly one is stored;
// then rollback (the old behaviour is back), dry run twice, apply again.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
async function begin(c, who) {
  await c.query("begin"); await c.query("set local role authenticated");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
}
async function run(c, who, sql) {
  await begin(c, who);
  try { const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows, n: r.rowCount }; }
  catch (e) { await c.query("rollback").catch(() => {}); return { ok: false, error: e.message }; }
}
const later = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async () => {
  const pg = await start(54397); let c, c2;
  try {
    c = await build(pg, "dbaudit1218"); c2 = await pg.conn("dbaudit1218");
    let day = 30;
    // one reserve, turned into a booking by phone A and (a moment later, from its old copy) by phone B
    const noopCase = async () => {
      day++;
      const h = await run(c, "agentA", "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration, hold_until) values ('" + R.ilkin + "', current_date + " + day + ", '11:00', 'Rezerv', '050 555 44 33', 0, 0, 'hold', 60, now() + interval '2 days') returning id");
      if (!h.ok) throw new Error(h.error);
      const id = h.rows[0].id;
      await begin(c, "agentA"); await begin(c2, "agentA");
      const a = await c.query("update public.appts set status = 'wait' where id = '" + id + "' returning id");
      const pb = c2.query("update public.appts set status = 'wait' where id = '" + id + "' returning id").then((r) => r, (e) => ({ err: e.message }));
      await later(300); await c.query("commit");
      const b = await pb; await c2.query("commit").catch(() => {});
      const row = (await c.query("select updated_at, booked_at, status from public.appts where id = $1", [id])).rows[0];
      const aud = +(await c.query("select count(*) n from public.audit_log where row_id = $1 and op = 'UPDATE'", [id])).rows[0].n;
      return { id, a: a.rowCount, b: b.err ? b.err : b.rowCount, row, aud };
    };
    let r = await noopCase();
    check(r.a === 1 && r.row.status === "wait" && r.row.booked_at, "(phone A turned the reserve into a booking)");
    check(r.b === 1, "1) phone B's same change gets its row back (was: none → «yazı artıq yoxdur»): " + r.b);
    check(r.aud === 1, "1) only one journal line for the two requests: " + r.aud);
    const before = (await c.query("select updated_at from public.appts where id = $1", [r.id])).rows[0].updated_at;
    const same = await run(c, "agentA", "update public.appts set status = 'wait', name = 'Rezerv' where id = '" + r.id + "' returning id");
    const after = (await c.query("select updated_at from public.appts where id = $1", [r.id])).rows[0].updated_at;
    check(same.ok && same.n === 1 && +after === +before, "1) a change to the same values returns the row and keeps updated_at");
    const other = await run(c, "agentB", "update public.appts set name = 'Rezerv' where id = '" + r.id + "' returning id");
    check(other.ok && other.n === 1, "1) also for another agent (nothing changes, so it is no edit of someone else's row): " + (other.error || ""));
    const real = await run(c, "agentA", "update public.appts set confirmed = true where id = '" + r.id + "' returning id");
    const r2 = (await c.query("select updated_at, confirmed from public.appts where id = $1", [r.id])).rows[0];
    const aud2 = +(await c.query("select count(*) n from public.audit_log where row_id = $1 and op = 'UPDATE'", [r.id])).rows[0].n;
    check(real.ok && r2.confirmed && +r2.updated_at > +after && aud2 === 2, "1) a real change still stamps updated_at and is journalled");
    const forge = await run(c, "agentB", "update public.appts set time = '15:00' where id = '" + r.id + "' returning id");
    check(!forge.ok && /Yalniz yazan/.test(forge.error), "1) another agent still cannot change it: " + (forge.error || "saved!"));
    // 2) two admins restore at once
    const restoreCase = async () => {
      day++;
      const ins = await run(c, "agentA", "insert into public.appts (reader_id, date, time, name, phone, price, share, duration) values ('" + R.ali + "', current_date + " + day + ", '12:00', 'Silinən', '050 555 44 22', 0, 0, 60) returning id");
      const id = ins.rows[0].id;
      await run(c, "agentA", "delete from public.appts where id = '" + id + "'");
      const aid = (await c.query("select id from public.audit_log where row_id = $1 and op = 'DELETE'", [id])).rows[0].id;
      await begin(c, "owner"); await begin(c2, "admin2");
      await c.query("select public.ruqya_restore(" + aid + ")");
      const p2 = c2.query("select public.ruqya_restore(" + aid + ")").then(() => "ok", (e) => e.message);
      await later(300); await c.query("commit");
      const m = await p2; await c2.query("rollback").catch(() => {});
      return m;
    };
    let m = await restoreCase();
    check(/Artiq berpa olunub/.test(m), "2) the second admin hears «Artiq berpa olunub»: " + m);
    // 3) overlapping bookings from two phones at once
    day++;
    await begin(c, "agentA"); await begin(c2, "agentB");
    await c.query("insert into public.appts (reader_id, date, time, name, phone, price, share, duration) values ('" + R.ilkin + "', current_date + " + day + ", '10:00', 'Biri', '050 555 44 11', 0, 0, 90)");
    const p3 = c2.query("insert into public.appts (reader_id, date, time, name, phone, price, share, duration) values ('" + R.ilkin + "', current_date + " + day + ", '10:30', 'Digeri', '050 555 44 10', 0, 0, 60)").then(() => "ok", (e) => e.message);
    await later(300); await c.query("commit");
    const m3 = await p3; await c2.query("rollback").catch(() => {});
    const n3 = +(await c.query("select count(*) n from public.appts where reader_id = $1 and date = current_date + " + day, [R.ilkin])).rows[0].n;
    check(/Bu saat artiq tutulub/.test(m3) && n3 === 1, "3) one of two overlapping bookings made at once is refused: " + m3 + ", rows " + n3);
    // rollback: the old behaviour is back
    await c.query(SQL("rollback-2026-12-18-db-audit.sql"));
    r = await noopCase();
    check(r.b === 0, "rollback: the same change gets no row back again (the old behaviour)");
    m = await restoreCase();
    check(/duplicate key/.test(m), "rollback: ruqya_restore as before: " + m);
    // dry run twice, then apply (safe to run again)
    for (let i = 0; i < 2; i++) { await c.query("begin"); await c.query(SQL("2026-12-18-db-audit.sql")); await c.query("rollback"); }
    await c.query(SQL("2026-12-18-db-audit.sql")); await c.query(SQL("2026-12-18-db-audit.sql"));
    r = await noopCase();
    check(r.b === 1 && r.aud === 1, "applied again: the same change returns its row");
    const tg = (await c.query("select string_agg(tgname, ',' order by tgname) t from pg_trigger where tgrelid = 'public.appts'::regclass and tgname like '%noop%'")).rows[0].t;
    check(tg === "ruqya_z_noop", "one no-op trigger on appts: " + tg);
    const acl = (await c.query("select has_function_privilege('anon', 'public.ruqya_restore(bigint)', 'execute') a, has_function_privilege('authenticated', 'public.ruqya_keep_noop()', 'execute') k")).rows[0];
    check(!acl.a && !acl.k, "rights: anon cannot restore, nobody calls the trigger function");
  } finally { if (c2) await c2.end().catch(() => {}); if (c) await c.end().catch(() => {}); await pg.stop(); }
};
