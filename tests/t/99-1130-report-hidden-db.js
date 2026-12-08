// 30.11 (errors, also future ones) — sql/2026-11-report-hidden.sql on the copy database:
//  1) «Axşam hesabatı» leaves out the staff kept out of the statistics (staff.hide_stats) — «yazıldı», «seans» and «ləğv»
//     as Statistika → «Bu gün» shows them; products stay counted for everybody (as the app's product table);
//  2) the VIP mark counts a cancelled booking marked «Satış edildi» (follow = 3) as a visit, like the patient's card;
//  rights unchanged; the rollback brings back the old texts.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, R, upTo } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54396); let c;
  try {
    c = await build(pg, "rephid", { after: upTo("2026-12-report-no-kassa.sql") });   /* 08.12: the copy before the notifications were dropped */
    await c.query(SQL(process.env.RED ? "rollback-2026-11-report-hidden.sql" : "2026-11-report-hidden.sql"));   // RED=1: the code before the fix (the copy carries the fix)
    const bd = "(now() at time zone 'Asia/Baku')::date";
    await c.query("set session_replication_role = replica");
    await c.query("delete from public.appts"); await c.query("delete from public.product_sales");
    await c.query("update public.staff set hide_stats = true where id = $1", [U.agentB]);
    const ins = `insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, follow, note, created_by, created_at)
      values (gen_random_uuid(), $1, ${bd} + $2::int, $5, 60, $6, $7, 0, 0, $3, $8, '', $4, now() + $9::int * interval '1 day')`;
    // today: agent A writes 2 for today (one cancelled), the hidden agent B writes 3 (one cancelled), the specialist 1
    await c.query(ins, [R.ali, 0, "wait", U.agentA, "09:00", "P1", "050 000 11 01", 0, 0]);
    await c.query(ins, [R.ali, 0, "cancel", U.agentA, "10:30", "P2", "050 000 11 02", 0, 0]);
    await c.query(ins, [R.ilkin, 0, "wait", U.agentB, "09:00", "P3", "050 000 11 03", 0, 0]);
    await c.query(ins, [R.ilkin, 0, "wait", U.agentB, "10:30", "P4", "050 000 11 04", 0, 0]);
    await c.query(ins, [R.ilkin, 0, "cancel", U.agentB, "12:00", "P5", "050 000 11 05", 0, 0]);
    await c.query(ins, [R.ali, 0, "wait", U.spec, "14:00", "P6", "050 000 11 06", 0, 0]);
    await c.query(`insert into public.product_sales (id, date, amount, qty, names, created_by) values (gen_random_uuid(), ${bd}, 10, 1, 'Yağ', $1), (gen_random_uuid(), ${bd}, 20, 1, 'Bal', $2)`, [U.agentA, U.agentB]);
    // a patient with 4 sessions that took place and one cancelled booking marked «Satış edildi»: 5 visits on the card
    for (let i = 1; i <= 4; i++) await c.query(ins, [R.bos, -10 * i, "wait", U.agentA, "09:00", "Vip Xanım", "050 999 88 77", 0, -10 * i - 1]);
    await c.query(ins, [R.bos, -3, "cancel", U.agentA, "11:00", "Vip Xanım", "050 999 88 77", 3, -4]);
    await c.query("set session_replication_role = origin");

    const t = (await c.query(`select private.ruqya_day_report('az', ${bd}) a, private.ruqya_day_report('ru', ${bd}) r`)).rows[0];
    check(/hesabatı: yazıldı 2, seans 2, ləğv 1, satış 2 ədəd — 30 ₼$/.test(t.a), "the report as «Bu gün» (hidden agent left out, products all): " + t.a);
    check(/записано 2, сеансов 2, отмен 1, продажи 2 шт\. — 30 ₼$/.test(t.r), "ru: " + t.r);

    const mk = (await as(c, "owner", "select k, vip from public.ruqya_patient_marks(5) where vip")).rows;
    const key = (await c.query("select public.ruqya_pkey('050 999 88 77', 'Vip Xanım') k")).rows[0].k;
    check(mk.some((x) => x.k === key), "5 visits with «Satış edildi» = VIP: " + JSON.stringify(mk));
    const hist = (await as(c, "owner", `select n from public.ruqya_hist_patients_page(${bd} + 1, ${bd} - 700, '', 1000) where k = $1`, [key])).rows[0];
    check(hist && hist.n === 5, "the card's own count is 5 too: " + JSON.stringify(hist));

    const rt = (await c.query(`select has_function_privilege('authenticated','private.ruqya_day_report(text,date)','execute') a,
      has_function_privilege('anon','public.ruqya_patient_marks(integer)','execute') b, has_function_privilege('authenticated','public.ruqya_patient_marks(integer)','execute') c2,
      (select prosecdef from pg_proc where proname = 'ruqya_patient_marks') d`)).rows[0];
    check(!rt.a && !rt.b && rt.c2 && !rt.d, "rights as before (marks: invoker, signed-in only; report text: nobody): " + JSON.stringify(rt));

    if (!process.env.RED) {
      await c.query(SQL("rollback-2026-11-report-hidden.sql"));
      const b = (await c.query(`select private.ruqya_day_report('az', ${bd}) a`)).rows[0].a;
      check(/yazıldı 5, seans 4, ləğv 2,/.test(b), "the rollback brings back the old count: " + b);
    }
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
