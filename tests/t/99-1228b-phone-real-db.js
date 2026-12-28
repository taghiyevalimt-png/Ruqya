// 28.12 (owner), the database part (sql/2026-12-28-phone-real.sql): no booking with a number that does not look real, also from an
// old app version; reserves, old bookings, cancelling and deleting a patient's data go on; the rollback gives back the old state.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), L = require("../lib"), { check } = L;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54396); let c;
  try {
    c = await build(pg, "phonereal");
    const run = async (who, q, a, keep) => { await c.query("begin");
      try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U[who], role: "authenticated" })]);
        const r = await c.query(q, a); await c.query(keep ? "commit" : "rollback"); return { ok: true, n: r.rowCount }; } catch (e) { await c.query("rollback"); return { ok: false, e: e.message }; } };
    let day = 40; const ins = (who, phone, st, keep, id) => run(who, "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, hold_until) values (coalesce($5::uuid, gen_random_uuid()), $1, current_date + $2::int, '12:00', 60, 'Yeni', $3, 0, 0, $4, '', case when $4 = 'hold' then now() + interval '2 days' end)", [R.bos, ++day, phone, st || "wait", id || null], keep);
    const bad = (r, m) => check(!r.ok && r.e === "Qayda: telefon nomre", m + ": " + (r.ok ? "allowed" : r.e)), ok = (r, m) => check(r.ok && r.n > 0, m + ": " + (r.ok ? "rows " + r.n : r.e));
    for (const x of ["N", ".", "678", "0000", "000000000", "051834111", "+994 50 234 56"]) for (const w of ["agentA", "admin2", "spec"]) bad(await ins(w, x), w + " «" + x + "»");
    for (const x of ["050 234 56 78", "50 234 56 78", "+994 50 234 56 78", "+7 912 345-67-89", "+1 (365) 555-0123", "050 234 56 78 / 055 345 67 89", "055 / 050 234 56 78", "٠٥٠ ٢٣٤ ٥٦ ٧٨"]) ok(await ins("agentA", x), "«" + x + "»");
    // SQL and its copy in tests/lib.js say the same
    let seed = 11; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, xs = []; for (let i = 0; i < 4000; i++) { let x = ["", "0", "994", "+994", "00", "7", "050", "0099450"][rnd(8)]; const n = rnd(18); for (let j = 0; j < n; j++) x += rnd(4) ? rnd(10) : [" ", "/", "a", "0"][rnd(4)]; xs.push(x); }
    const rs = (await c.query("select x, private.ruqya_phone_real(x) v from unnest($1::text[]) x", [xs])).rows, df = rs.filter((r) => r.v !== L.phoneRealSql(r.x));
    check(rs.length === 4000 && !df.length, "SQL and the test copy differ: " + JSON.stringify(df.slice(0, 5)));
    // a reserve needs a real number too (17:51); one written before keeps its «K» until it becomes a booking
    bad(await ins("agentA", "K", "hold"), "a new reserve with «K»"); ok(await ins("agentA", "055 345 67 89", "hold"), "a reserve with a real number");
    const h = "ca000000-0000-4000-8000-000000000001"; ok(await ins("agentA", "055 345 67 80", "hold", true, h), "a reserve"); await c.query("alter table public.appts disable trigger user"); await c.query("update public.appts set phone='K' where id=$1", [h]); await c.query("alter table public.appts enable trigger user");
    ok(await run("agentA", "update public.appts set note='y' where id=$1", [h]), "an old reserve with «K» is changed"); bad(await run("agentA", "update public.appts set phone='L' where id=$1", [h]), "… not with another fake number");
    bad(await run("agentA", "update public.appts set status='wait' where id=$1", [h]), "a reserve with «K» → booking");
    ok(await run("agentA", "update public.appts set phone='055 345 67 89' where id=$1", [h], true), "the reserve gets a number");
    ok(await run("agentA", "update public.appts set status='wait' where id=$1", [h]), "then it becomes a booking");
    // an old booking keeps its «N»
    const a = "c0000000-0000-4000-8000-000000000003"; await c.query("alter table public.appts disable trigger user"); await c.query("update public.appts set phone='N' where id=$1", [a]); await c.query("alter table public.appts enable trigger user");
    ok(await run("agentA", "update public.appts set time='13:30', note='x' where id=$1", [a]), "an old «N» booking is moved");
    ok(await run("agentA", "update public.appts set status='cancel' where id=$1", [a]), "… cancelled");
    bad(await run("agentA", "update public.appts set phone='777' where id=$1", [a]), "… another fake number");
    ok(await run("agentA", "update public.appts set phone='050 234 56 78' where id=$1", [a]), "… a real number");
    const key = (await c.query("select public.ruqya_pkey(phone, name) k from public.appts where id=$1", [a])).rows[0].k, an = await run("owner", "select public.ruqya_anonymize($1)", [key]); check(an.ok, "deleting a patient's data: " + an.e);
    const def = async () => (await c.query("select prosrc from pg_proc where proname='ruqya_appt_rules'")).rows[0].prosrc;
    const now = await def(); await c.query(read("2026-12-28-phone-real-hold.sql")); check(now === await def(), "safe to run again");
    await c.query(read("rollback-2026-12-28-phone-real-hold.sql")); ok(await ins("agentA", "K", "hold"), "after the first rollback a reserve may wait again"); bad(await ins("agentA", "K"), "… a booking may not");
    await c.query(read("rollback-2026-12-28-phone-real.sql")); ok(await ins("agentA", "N"), "after the rollback «N» is taken again");
  } finally { if (c) await c.end(); await pg.stop(); }
};
