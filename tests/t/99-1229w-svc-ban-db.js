// 29.12 (owner), the database part (sql/2026-12-29-svc-ban*.sql): «Ruqya» is refused for the specialists who do not do it, for everybody
// (admins too); old bookings go on; the data file changes only the service of theirs; rollbacks give all back.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), { check } = require("../lib");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54397); let c;
  try {
    c = await build(pg, "svcban");
    const run = async (who, q, a, keep) => { await c.query("begin");
      try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U[who], role: "authenticated" })]);
        const r = await c.query(q, a); await c.query(keep ? "commit" : "rollback"); return { ok: true, n: r.rowCount }; } catch (e) { await c.query("rollback"); return { ok: false, e: e.message }; } };
    const RU = "d1000000-0000-4000-8000-000000000001", GU = "d1000000-0000-4000-8000-000000000002", OLD = ["d2000000-0000-4000-8000-000000000001", "d2000000-0000-4000-8000-000000000002", "d2000000-0000-4000-8000-000000000003", "d2000000-0000-4000-8000-000000000004"];
    await c.query("set session_replication_role = replica");
    await c.query("insert into public.readers (id, name, price, share) values ($1,'Ruhanə',0,0), ($2,'Dr. Günel',0,0)", [RU, GU]);
    const put = (id, r, d, t, sv, st) => c.query("insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, created_by, service, created_at) values ($1,$2,current_date+$3::int,$4,90,'Köhnə','050 234 56 78',0,0,$7,'',$5,$6, now() - interval '9 days')", [id, r, d, t, U.agentA, sv, st || "wait"]);
    await put(OLD[0], RU, -3, "10:00", "Ruqya"); await put(OLD[1], GU, -3, "10:00", "Ruqya", "cancel"); await put(OLD[2], RU, -3, "12:00", "Hicama"); await put(OLD[3], R.bos, -3, "16:00", "Ruqya");
    await c.query("set session_replication_role = origin");
    let day = 40; const ins = (who, r, sv, st) => run(who, "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, service, hold_until) values (gen_random_uuid(), $1, current_date + $2::int, '12:00', 60, 'Yeni', '050 234 56 78', 0, 0, $4, '', $3, case when $4 = 'hold' then now() + interval '2 days' end)", [r, ++day, sv, st || "wait"]);
    const bad = (r, m) => check(!r.ok && r.e === "Qayda: xidmet mutexessis", m + ": " + (r.ok ? "allowed" : r.e)), ok = (r, m) => check(r.ok && r.n > 0, m + ": " + (r.ok ? "rows " + r.n : r.e));
    ok(await ins("agentA", RU, "Ruqya"), "without the row «svc_ban» nothing is refused");
    const snap = async () => (await c.query("select id, reader_id, date, time, duration, name, phone, status, created_by, created_at, service from public.appts order by id")).rows;
    const b4 = await snap(); await c.query(read("2026-12-29-svc-ban-data.sql")); const af = await snap();
    const sv = (l) => OLD.map((id) => l.find((x) => x.id === id).service).join();
    check(sv(af) === "Masaj,Dr.Günel,Hicama,Ruqya", "the old bookings: " + sv(af)); const strip = (l) => JSON.stringify(l.map((x) => ({ ...x, service: 0 }))); check(strip(b4) === strip(af), "nothing but the service is changed");
    await c.query(read("2026-12-29-svc-ban-data.sql")); await c.query(read("2026-12-29-svc-ban.sql")); check(JSON.stringify(await snap()) === JSON.stringify(af), "safe to run again");
    for (const w of ["agentA", "owner", "admin2"]) for (const r of [RU, GU]) { bad(await ins(w, r, "Ruqya"), w + ", a booking"); bad(await ins(w, r, "Ruqya", "hold"), w + ", a reserve"); ok(await ins(w, r, "Masaj"), w + ", Masaj"); ok(await ins(w, r, "Dr.Günel"), w + ", Dr.Günel"); }
    bad(await run("agentA", "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note) values (gen_random_uuid(), $1, current_date + 30, '12:00', 60, 'Yeni', '050 234 56 78', 0, 0, 'wait', '')", [RU]), "no service given: the default of the table is «Ruqya»");
    ok(await ins("agentA", R.ilkin, "Ruqya"), "the others as before");
    bad(await run("agentA", "update public.appts set service='Ruqya' where id=$1", [OLD[0]]), "service changed to Ruqya"); bad(await run("owner", "update public.appts set reader_id=$2 where id=$1", [OLD[3], RU]), "a Ruqya booking given to Ruhanə");
    ok(await run("owner", "update public.appts set reader_id=$2, service='Masaj' where id=$1", [OLD[3], RU]), "… with Masaj");
    await c.query("alter table public.appts disable trigger user"); await c.query("update public.appts set service='Ruqya' where id=$1", [OLD[0]]); await c.query("alter table public.appts enable trigger user");
    ok(await run("agentA", "update public.appts set note='x', status='cancel', reader_id=reader_id, service=service where id=$1", [OLD[0]]), "an old one is cancelled, corrected"); await c.query("update public.appts set service='Masaj' where id=$1", [OLD[0]]);
    check(!(await run("agentA", "update public.app_settings set value='{\"b\":{}}' where id='svc_ban'")).n, "an agent cannot lift the ban");
    // rollbacks: the data from the journal (the file names the day 29.12.2026; here — today)
    const q = read("rollback-2026-12-29-svc-ban-data.sql"); check(/'2026-12-29 00:00\+04'/.test(q) && /'2026-12-30 00:00\+04'/.test(q), "the day in the rollback");
    await c.query("delete from public.audit_log where old->>'service'='Masaj'"); await c.query(q.replace("'2026-12-29 00:00+04'", "now() - interval '1 day'").replace("'2026-12-30 00:00+04'", "now() + interval '1 day'")); const back = await snap();
    check(sv(back) === "Ruqya,Ruqya,Hicama,Ruqya", "after the data rollback: " + sv(back)); await c.query(read("rollback-2026-12-29-svc-ban.sql")); ok(await ins("agentA", RU, "Ruqya"), "after the rollback allowed again");
    await c.query(read("2026-12-29-svc-ban.sql"));
  } finally { if (c) await c.end(); await pg.stop(); }
};
