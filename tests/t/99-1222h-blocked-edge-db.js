// 22.12 «Qara siyahı», second look at the database part (sql/2026-12-22-blocked-phones.sql):
//  a booking that had the blocked number before keeps it, also written otherwise or beside another number (the app lets it
//  through, the server refused it); an account without a role does not learn which numbers are blocked; Arabic, Persian
//  and full-width digits are digits (a request past the app).
const { start } = require("../localpg"), { build, as, U, R } = require("../dbcopy"), { check } = require("../lib");
module.exports = async () => {
  const pg = await start(54397); let c;
  try {
    c = await build(pg, "blockededge");
    let day = 60, seq = 0;
    const nid = () => "c3000000-0000-4000-8000-" + String(++seq).padStart(12, "0");
    const INS = "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, place) values ($1,$2,current_date+$3::int,'11:00',90,'Bəla',$4,0,0,$5,'','ofis')";
    const row = (ph, st) => [nid(), R.ali, ++day, ph, st || "wait"];
    const seedRow = async (ph, st) => { const a = row(ph, st); await c.query(INS, a); await c.query("update public.appts set created_by=$2 where id=$1", [a[0], U.agentA]); return a[0]; };
    const plus = await seedRow("+994 50 111 22 33"), two = await seedRow("0501112233 / 0557778899"), can = await seedRow("+994501112233", "cancel"), other = await seedRow("0554445566");
    await c.query("insert into public.blocked_phones (phone, name) values ('050 111 22 33', 'Bəla')");
    const upd = (id, set) => as(c, "agentA", "update public.appts set " + set + " where id=$1", [id]);
    const banned = (r, m) => check(!r.ok && r.code === "P0001", m + ": " + (r.ok ? "allowed" : r.code + " " + r.error));
    for (const [id, set, m] of [[plus, "phone='050 111 22 33'", "+994 written as 050"], [plus, "phone='050 111 22 33', date=date+300", "and moved"], [plus, "phone='+994 50 111 22 33 / 055 999 00 11'", "a second number added"],
      [two, "phone='0501112233'", "the other number taken out"], [two, "phone='0501112233 / 0557778800'", "the other number corrected"]]) {
      const r = await upd(id, set); check(r.ok && r.rowCount === 1, "stays allowed — " + m + ": " + (r.ok ? r.rowCount : r.code + " " + r.error)); }
    banned(await upd(can, "status='wait', phone='050 111 22 33'"), "a cancelled one taken back, written otherwise");
    banned(await upd(other, "phone='0501112233'"), "the number typed into another booking");
    // an old visit moved to a coming day is a new booking; an old visit corrected in the past stays allowed; the admin may
    const old1 = await seedRow("0501112233"); await c.query("alter table public.appts disable trigger user"); await c.query("update public.appts set date=current_date-9 where id=$1", [old1]); await c.query("alter table public.appts enable trigger user");
    banned(await upd(old1, "date=current_date+400"), "an old visit moved to a coming day");
    let q = await upd(old1, "note='düzəliş'"); check(q.ok && q.rowCount === 1, "a note on an old visit stays allowed: " + (q.error || ""));
    q = await as(c, "admin2", "update public.appts set date=current_date+401 where id=$1", [old1]); check(q.ok && q.rowCount === 1, "an admin moves it: " + (q.error || ""));
    // no role: the same answer for a blocked and for a free number
    const p1 = await as(c, "pending", INS, row("0501112233")), p2 = await as(c, "pending", INS, row("0509998877"));
    check(p1.code === "42501" && p2.code === "42501" && p1.error === p2.error, "no role learns nothing: " + p1.code + " " + p1.error + " / " + p2.code);
    for (const ph of ["٠٥٠١١١٢٢٣٣", "۰۵۰۱۱۱۲۲۳۳", "０５０１１１２２３３"]) banned(await as(c, "agentA", INS, row(ph)), "digits " + ph);
    const r = await as(c, "owner", "insert into public.blocked_phones (phone) values ('٠٥٥١٢٣١٢١٢') returning k"); check(r.ok && r.rows[0].k === "551231212", "blocked in Arabic digits: " + (r.ok ? r.rows[0].k : r.error));
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
