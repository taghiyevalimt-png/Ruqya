// 28.12, database: the new number rule together with the other triggers of appts, on every way a row is written: the repeated save
// after a lost answer, a cancelled booking taken back, a deleted old «N» booking / «K» reserve brought back by an admin, one name for
// two patients, deleting a patient's data, a specialist, an account without a role; rights on the new function; the files run again
// and taken back (the heads of the files must say what order they need).
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), L = require("../lib"), { check } = L;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54396); let c;
  try {
    c = await build(pg, "h4_paths");
    const as = async (who, q, a, keep) => { await c.query("begin");
      try { await c.query("set local role " + (who === "anon" ? "anon" : "authenticated")); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(who === "anon" ? { role: "anon" } : { sub: U[who], role: "authenticated" })]);
        const r = await c.query(q, a); await c.query(keep === false ? "rollback" : "commit"); return { ok: true, n: r.rowCount, rows: r.rows }; } catch (e) { await c.query("rollback"); return { ok: false, e: e.message, code: e.code }; } };
    const no = (r, re, m) => check(!r.ok && re.test(r.e), m + ": " + (r.ok ? "allowed" : r.e)), ok = (r, m) => check(r.ok && r.n > 0, m + ": " + (r.ok ? "rows " + r.n : r.e)), NUM = /^Qayda: telefon nomre$/;
    const raw = async (q, a) => { await c.query("set session_replication_role = replica"); await c.query(q, a); await c.query("set session_replication_role = origin"); };
    const one = async (id) => (await c.query("select * from public.appts where id=$1", [id])).rows[0];
    const id = (n) => "ca000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
    const up = (who, i, day, phone, st, name) => as(who, "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, hold_until) values ($1,$2,current_date+$3::int,'12:00',60,$6,$4,0,0,$5,'',case when $5='hold' then now()+interval '2 days' end) on conflict (id) do update set reader_id=excluded.reader_id, date=excluded.date, time=excluded.time, duration=excluded.duration, name=excluded.name, phone=excluded.phone, status=excluded.status, note=excluded.note, hold_until=excluded.hold_until", [id(i), R.bos, day, phone, st || "wait", name || "Yeni"]);
    const seed = (i, day, phone, st, by, name) => raw("insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, created_by, hold_until) values ($1,$2,current_date+$3::int,'12:00',60,$6,$4,0,0,$5,'',$7,case when $5='hold' then now()+interval '2 days' end)", [id(i), R.bos, day, phone, st, name || "Köhnə", U[by || "agentA"]]);
    // the same save twice, the second with a corrected field (the answer to the first was lost)
    ok(await up("agentA", 1, 41, "050 234 56 78"), "a new booking"); ok(await up("agentA", 1, 41, "050 234 56 78"), "the same save again"); ok(await up("agentA", 1, 42, "055 234 56 78"), "again with changed fields");
    check((await one(id(1))).phone === "055 234 56 78" && (await c.query("select count(*)::int n from public.appts where id=$1", [id(1)])).rows[0].n === 1, "one row, the last number");
    ok(await up("agentA", 2, 43, "050 234 56 79", "hold"), "a new reserve"); ok(await up("agentA", 2, 43, "050 234 56 79", "hold"), "the same reserve again");
    no(await up("spec", 3, 44, "N"), NUM, "a specialist, «N»");
    check(!(await up("pending", 3, 44, "050 234 56 78")).ok && !(await up("anon", 3, 44, "050 234 56 78")).ok, "no role, no booking");
    // an old «N» booking: cancelled and taken back, moved, renamed, number given
    await seed(10, 45, "N", "wait"); ok(await as("agentA", "update public.appts set status='cancel' where id=$1", [id(10)]), "old «N»: cancelled"); ok(await as("agentA", "update public.appts set status='wait' where id=$1", [id(10)]), "… taken back");
    ok(await as("admin2", "update public.appts set status='noshow' where id=$1", [id(10)]), "… «Gəlmədi»"); ok(await as("admin2", "update public.appts set status='wait', time='14:00' where id=$1", [id(10)]), "… back at another time");
    ok(await as("admin2", "update public.appts set name='Başqa ad' where id=$1", [id(10)]), "… renamed"); no(await as("admin2", "update public.appts set phone='0000' where id=$1", [id(10)]), NUM, "… an admin's fake number");
    // deleted, then brought back from the journal, by an admin: a booking and a reserve with an old fake number
    await seed(11, 46, "K", "hold");
    for (const i of [10, 11]) { const was = await one(id(i)); ok(await as("owner", "delete from public.appts where id=$1", [id(i)]), "deleted " + i);
      const l = (await c.query("select id from public.audit_log where op='DELETE' and row_id=$1 order by id desc limit 1", [id(i)])).rows[0].id;
      no(await as("agentA", "select public.ruqya_restore($1)", [l]), /admin/, "an agent brings nothing back"); ok(await as("owner", "select public.ruqya_restore($1)", [l]), "an old row with «" + was.phone + "» comes back");
      const now = await one(id(i)); check(now && now.phone === was.phone && now.status === was.status && now.created_by === was.created_by, "… as it was"); }
    // an expired «K» reserve gets its number and becomes a booking
    await raw("update public.appts set hold_until = now() - interval '1 hour' where id=$1", [id(11)]);
    no(await as("agentA", "update public.appts set status='wait' where id=$1", [id(11)]), NUM, "an expired reserve with «K» → booking"); ok(await as("agentA", "update public.appts set phone='055 345 67 89' where id=$1", [id(11)]), "… gets a number"); ok(await as("agentA", "update public.appts set status='wait' where id=$1", [id(11)]), "… becomes a booking");
    // the black list and a time that is taken still answer with their own words
    no(await up("agentA", 20, 47, "070 999 88 77"), /qara siyahi/, "a blocked number"); ok(await up("admin2", 20, 47, "070 999 88 77"), "… an admin may"); no(await up("agentA", 21, 47, "050 234 56 80"), /Bu saat artiq/, "a taken time");
    // one name for the patients of one number: also a reserve, a cancelled one and an odd old number stay as they are
    await seed(30, 50, "0000000", "wait", "agentB", "Leyla"); await seed(31, 51, "0000000", "cancel", "agentA", "Leyle X"); await seed(32, 52, "0000000", "hold", "agentA", "Leyla Y");
    const keys = (await c.query("select array_agg(distinct public.ruqya_pkey(phone,name)) k from public.appts where phone='0000000'")).rows[0].k;
    const mg = await as("owner", "select public.ruqya_merge_patients($1,'Leyla') n", [keys]); check(mg.ok && mg.rows[0].n === 2, "one name for all: " + (mg.e || mg.rows[0].n));
    check((await c.query("select count(*)::int n from public.appts where phone='0000000' and name='Leyla'")).rows[0].n === 3, "… the numbers stay");
    // a patient's data deleted: booking, reserve and cancelled one with an old number, the journal too; such rows can still be changed
    const an = await as("owner", "select public.ruqya_anonymize($1) n", [(await c.query("select public.ruqya_pkey('0000000','Leyla') k")).rows[0].k]); check(an.ok && an.rows[0].n === 3, "a patient's data deleted: " + (an.e || an.rows[0].n));
    check((await c.query("select count(*)::int n from public.audit_log where coalesce(new->>'phone',old->>'phone')='0000000'")).rows[0].n === 0, "… and in the journal");
    for (const i of [30, 32]) ok(await as("owner", "update public.appts set status=case when status='hold' then 'wait' else 'cancel' end where id=$1", [id(i)]), "an emptied booking goes on " + i);
    // rights
    const g = async (r, f, p) => (await c.query("select has_function_privilege($1,$2,'execute') v", [r, f])).rows[0].v;
    check(await g("authenticated", "private.ruqya_phone_real(text)") && !(await g("anon", "private.ruqya_phone_real(text)")), "rights on ruqya_phone_real"); check(!(await g("authenticated", "public.ruqya_appt_rules()")) && !(await g("anon", "public.ruqya_appt_rules()")), "rights on ruqya_appt_rules");
    // run again: each file, and both in the order of their names («…-real-hold.sql» stands before «…-real.sql» in a list)
    const A = "2026-12-28-phone-real.sql", B = "2026-12-28-phone-real-hold.sql";
    for (const l of [[A, B], [B, B]]) { for (const f of l) await c.query(read(f)); no(await up("agentA", 60, 60, "K", "hold"), NUM, "after running again " + l.join(", ") + " a reserve with «K»"); no(await up("agentA", 60, 60, "N"), NUM, "… a booking with «N»"); }
    // the first file alone lets a reserve wait again: its head must say that the second follows
    await c.query(read(A)); const lost = (await up("agentA", 60, 60, "K", "hold")).ok; check(!lost || /Run sql\/2026-12-28-phone-real-hold\.sql after it/.test(read(A)), "«" + A + "» run again loses the reserve rule and does not say so"); await c.query("delete from public.appts where id=$1", [id(60)]);
    // its rollback alone gives a working database (both rules gone); the other rollback after it would stop every booking: the head says so
    await c.query(read("rollback-" + A)); ok(await up("agentA", 60, 60, "N"), "after the rollback «N» is taken again"); await c.query("delete from public.appts where id=$1", [id(60)]);
    await c.query(read("rollback-" + B)); const dead = !(await up("agentA", 60, 60, "050 234 56 78")).ok; check(!dead || /never run rollback-2026-12-28-phone-real-hold\.sql after this file/.test(read("rollback-" + A)), "the rollbacks in the wrong order stop every booking and the file does not say so");
  } finally { if (c) await c.end(); await pg.stop(); }
};
