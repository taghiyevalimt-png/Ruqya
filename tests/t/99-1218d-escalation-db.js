// 18.12 (round 7, security pass 2): role escalation probes on a copy of the database — every role (owner, admin2,
// agentA, agentB, spec, pending, anon, an anonymous sign-in) against every table the app writes, with direct requests
// the app never sends. Two holes, closed by sql/2026-12-18-escalation.sql:
//  H1 the id of a booking / break / statistics correction could be changed (journal cut, ghost rows on other phones,
//     a deleted booking's id taken so that «Bərpa et» restores nothing);
//  H2 appts.share had no bounds (-1e30, 300 digits).
// The copy is first built WITHOUT the migration (the holes are there), then with it; the rest of the matrix must
// stay as it is (allowed / refused the same). Then rollback (holes back), dry run twice, apply again.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, R, AFTER } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const MIG = "2026-12-18-escalation.sql", RB = "rollback-2026-12-18-escalation.sql";
const A1 = "c0000000-0000-4000-8000-000000000001" /* agentB, Əli */, A3 = "c0000000-0000-4000-8000-000000000003" /* agentA, Əli */, A4 = "c0000000-0000-4000-8000-000000000004" /* agentB, cancelled */;
const BRK = "d0000000-0000-4000-8000-000000000001", SE = "a1000000-0000-4000-8000-000000000001" /* agentB's correction */;
const ins = (who, extra, vals) => "insert into appts (reader_id,date,time,name,phone,price,share,status,place,service" + extra + ") values (" + vals + ")";
const newB = (rid, share) => ins("", "", "'" + rid + "',current_date+5,'10:00','N','0501112233',0," + share + ",'wait','ofis','Ruqya'");
// [who, sql, expected]: "ok" = goes through (rows changed / returned), "no" = error, "0" = runs but touches nothing,
// a function = checks the returned rows
const HOLES = [
  ["agentA", "update appts set id=gen_random_uuid() where id='" + A3 + "' returning id", "no"],              // own booking
  ["agentA", "update breaks set id=gen_random_uuid() where id='" + BRK + "' returning id", "no"],            // any break
  ["agentB", "update stat_edits set id=gen_random_uuid() where id='" + SE + "' returning id", "no"],         // own correction
  ["agentA", "update appts set share=-1e30 where id='" + A3 + "'", "no"],
  ["agentA", "update appts set share=1e300 where id='" + A3 + "'", "no"],
  ["agentA", newB(R.bos, -5), "no"],
];
const SAME = [
  // appts: someone else's booking
  ["agentA", "update appts set name='X' where id='" + A1 + "'", "no"],
  ["agentA", "update appts set status='cancel' where id='" + A1 + "'", "no"],
  ["agentA", "update appts set reader_id='" + R.bos + "' where id='" + A1 + "'", "no"],
  ["agentA", "update appts set price=999 where id='" + A1 + "'", "no"],
  ["agentA", "update appts set created_by='" + U.agentA + "' where id='" + A1 + "' returning created_by", (r) => r[0].created_by === U.agentB],   // kept: no edit rights gained
  ["agentA", "update appts set follow=2 where id='" + A1 + "'", "no"],                                          // reminders only on cancelled
  ["agentA", "update appts set follow=2 where id='" + A4 + "'", "ok"],                                          // by design (reminders, any agent)
  ["agentA", "update appts set settled=true where id='" + A1 + "'", "ok"],                                      // by design («Ödəniş edib»)
  ["agentA", "delete from appts where id='" + A1 + "'", "no"],
  ["agentB", "update appts set id='" + A1 + "' where id='" + A1 + "' returning id", "ok"],                     // same id (upsert) still fine
  // forged stamps
  ["agentA", "update appts set booked_at='2020-01-01', created_at='2020-01-01', updated_at='2020-01-01' where id='" + A3 + "' returning booked_at, created_at", (r) => r[0].booked_at === null && new Date(r[0].created_at).getFullYear() > 2020],
  ["agentA", ins("", ",created_by,created_at,booked_at", "'" + R.bos + "',current_date+5,'10:00','N','0501112233',0,0,'wait','ofis','Ruqya','" + U.agentB + "','2020-01-01','2020-01-01'") + " returning created_by, created_at, booked_at", (r) => r[0].created_by === U.agentA && r[0].booked_at === null && new Date(r[0].created_at).getFullYear() > 2020],
  ["agentA", ins("", ",hold_until", "'" + R.bos + "',current_date+60,'10:00','N','0501112233',0,0,'hold','ofis','Ruqya',now()+interval '40 days'"), "no"],
  ["agentA", "update appts set status='hold', hold_until=now()+interval '1 day' where id='" + A3 + "'", "no"],
  ["agentA", "update appts set note=repeat('x',2001) where id='" + A3 + "'", "no"],
  ["agentA", "update appts set service='Evil' where id='" + A3 + "'", "no"],
  ["agentA", newB(R.bos, 0), "ok"],
  // specialist: only his column
  ["spec", "update appts set reader_id='" + R.ilkin + "' where id='" + A1 + "'", "no"],
  ["spec", newB(R.ilkin, 0), "no"],
  ["spec", "select count(*) n from appts where reader_id<>'" + R.ali + "'", (r) => +r[0].n === 0],
  ["spec", "select count(*) n from ruqya_hist_visits(ruqya_pkey('050 000 00 02','Pasiyent B-İlkin'),current_date+30,current_date-30)", (r) => +r[0].n === 0],
  ["spec", "update breaks set title='Y' where id='" + BRK + "'", "0"],
  ["spec", "insert into breaks (title,start_time,end_time,reader_id) values ('x','10:00','11:00','" + R.ilkin + "')", "no"],
  ["spec", "update staff set name='İlkin' where id='" + U.spec + "'", "no"],
  ["spec", "insert into stat_edits (kind,per,period_start,agent_id,col,value) values ('sales','day',current_date,'" + U.spec + "','a',9)", "no"],
  // staff
  ["agentA", "update staff set role='admin' where id='" + U.agentA + "'", "no"],
  ["agentA", "update staff set hide_stats=true where id='" + U.agentA + "'", "no"],
  ["agentA", "update staff set role=null where id='" + U.agentB + "'", "0"],
  ["agentA", "update staff set name='Əli' where id='" + U.agentA + "'", "no"],
  ["admin2", "update staff set role='agent' where id='" + U.owner + "'", "no"],
  ["pending", "update staff set role='agent' where id='" + U.pending + "'", "no"],
  // readers, settings, statistics, registrations, journal, errors
  ["agentA", "update readers set archived=true", "0"],
  ["agentA", "select price from readers", "no"],
  ["agentA", "select ruqya_set_color('" + R.ali + "','#000000')", "no"],
  ["agentA", "insert into app_settings (id,value) values ('edit_grants','{\"g\":{}}') on conflict (id) do update set value=excluded.value", "no"],
  ["agentA", "update app_settings set value='{}'", "0"],
  ["agentA", "insert into stat_edits (kind,per,period_start,agent_id,col,value) values ('sales','week',current_date,'" + U.agentB + "','a',9)", "no"],
  ["agentA", "update stat_edits set value=99", "0"],
  ["agentA", "insert into registrations (phone,created_by) values ('0501234567','" + U.agentB + "')", "no"],
  ["agentA", "insert into registrations (phone) values ('0501234567') returning created_by", (r) => r[0].created_by === U.agentA],
  ["agentA", "select count(*) n from audit_log", (r) => +r[0].n === 0],
  ["agentA", "select ruqya_restore(1)", "no"],
  ["agentA", "insert into app_errors (uid,m) values ('" + U.agentB + "','x')", "no"],
  // pending account: nothing
  ["pending", "select (select count(*) from appts)+(select count(*) from breaks)+(select count(*) from app_settings)+(select count(*) from registrations)+(select count(*) from stat_edits)+(select count(*) from audit_log) n", (r) => +r[0].n === 0],
  ["pending", newB(R.bos, 0), "no"],
  ["pending", "insert into registrations (phone) values ('0501234567')", "no"],
  ["anon", "select count(*) from staff", "no"],
  ["anon", "select ruqya_pkey('1','2')", "no"],
];
async function asJwt(c, claims, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]); const r = await c.query(sql); return { ok: true, rowCount: r.rowCount, rows: r.rows }; }
  catch (e) { return { ok: false, error: e.message }; } finally { await c.query("rollback"); }
}
const verdict = (r, exp) => typeof exp === "function" ? r.ok && exp(r.rows) : exp === "no" ? !r.ok : exp === "0" ? r.ok && r.rowCount === 0 : r.ok && r.rowCount > 0;
async function probe(c, list) { const bad = []; for (const [w, s, e] of list) { const r = await as(c, w, s); if (!verdict(r, e)) bad.push(w + ": " + s.slice(0, 80) + " → " + (r.ok ? "ok " + r.rowCount : r.error)); } return bad; }
module.exports = async () => {
  const pg = await start(54398); let c;
  try {
    c = await build(pg, "escal1218d", { after: AFTER.filter((f) => f !== MIG) });
    const holes0 = await probe(c, HOLES);
    check(holes0.length === HOLES.length, "without the migration every hole is open (" + holes0.length + "/" + HOLES.length + ")");
    await c.query(SQL(MIG));
    const h1 = await probe(c, HOLES); check(h1.length === 0, "H1/H2 refused: " + h1.join(" | "));
    const s1 = await probe(c, SAME); check(s1.length === 0, "the rest of the rights matrix as before: " + s1.join(" | "));
    // the server itself may still change an id (maintenance, service_role)
    await c.query("begin"); const sv = await c.query("update public.breaks set id = id where id = $1", [BRK]); await c.query("rollback");
    check(sv.rowCount === 1, "the database owner is not affected");
    // an anonymous sign-in (is_anonymous) — even with a staff member's id — sees and writes nothing
    const an = { sub: U.agentA, role: "authenticated", aud: "authenticated", is_anonymous: true };
    check(+(await asJwt(c, an, "select count(*) n from appts")).rows[0].n === 0, "anonymous sign-in reads no booking");
    check(!(await asJwt(c, an, newB(R.bos, 0))).ok, "anonymous sign-in writes no booking");
    check(!(await asJwt(c, { ...an, sub: "a0000000-0000-4000-8000-0000000000e9" }, "insert into staff (id,name) values ('a0000000-0000-4000-8000-0000000000e9','Anon')")).ok, "anonymous sign-in makes no staff row");
    // a new account cannot give itself a role
    const fr = await asJwt(c, { sub: "a0000000-0000-4000-8000-0000000000e8", role: "authenticated" }, "insert into staff (id,name,role) values ('a0000000-0000-4000-8000-0000000000e8','Fresh','admin') returning role");
    check(fr.ok && fr.rows[0].role === null, "a new account's role is cut to none");
    // an agent removed by the owner loses access at his very next request (RLS checks every request, no token wait)
    await c.query("begin");
    try {
      await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.owner, role: "authenticated" })]);
      await c.query("update staff set role = null where id = $1", [U.agentA]);
      await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.agentA, role: "authenticated" })]);
      check(+(await c.query("select count(*) n from appts")).rows[0].n === 0, "removed agent: reads nothing");
      check(+(await c.query("update appts set note = 'x' where id = '" + A3 + "'")).rowCount === 0, "removed agent: his own booking is not changed");
      await c.query("savepoint s"); let ok = true; try { await c.query(newB(R.bos, 0)); } catch (e) { ok = false; await c.query("rollback to s"); }
      check(!ok, "removed agent: no new booking");
      await c.query("savepoint s"); ok = true; try { await c.query("update staff set role = 'agent' where id = '" + U.agentA + "'"); } catch (e) { ok = false; await c.query("rollback to s"); }
      check(!ok, "removed agent: cannot give the role back to himself");
    } finally { await c.query("rollback"); }
    // rollback → holes back, rights the same; the migration runs twice
    await c.query(SQL(RB));
    check((await probe(c, HOLES)).length === HOLES.length, "rollback: the old behaviour is back");
    check((await probe(c, SAME)).length === 0, "rollback: the rest unchanged");
    await c.query("begin"); await c.query(SQL(MIG)); await c.query(SQL(MIG)); await c.query("rollback");   // dry run, twice
    await c.query(SQL(MIG)); await c.query(SQL(MIG));
    check((await probe(c, HOLES)).length === 0 && (await probe(c, SAME)).length === 0, "applied again (twice): same result");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
