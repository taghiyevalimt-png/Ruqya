// 08.12 (bug hunt after Kassa was removed 07.12): the evening report («Axşam hesabatı») still ended with
// «satış N ədəd — M ₼» — now it has only «yazıldı, seans, ləğv»; product sales on the day change nothing; the product
// tables are untouched; the report text stays closed to everybody; the rollback brings the old text back.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R, upTo } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54397); let c;
  try {
    c = await build(pg, "repnok", { after: upTo("2026-12-report-no-kassa.sql") });   /* 08.12: the copy before the notifications were dropped */
    await c.query(SQL("2026-11-report-hidden.sql"));
    if (!process.env.RED) await c.query(SQL("2026-12-report-no-kassa.sql"));
    const bd = "(now() at time zone 'Asia/Baku')::date";
    await c.query("set session_replication_role = replica");
    await c.query("delete from public.appts"); await c.query("delete from public.product_sales");
    const ins = `insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, follow, note, created_by, created_at)
      values (gen_random_uuid(), $1, ${bd}, $3, 60, $4, $5, 0, 0, $2, 0, '', $6, now())`;
    await c.query(ins, [R.ali, "wait", "09:00", "P1", "050 000 11 01", U.agentA]);
    await c.query(ins, [R.ali, "cancel", "10:30", "P2", "050 000 11 02", U.agentA]);
    await c.query(`insert into public.product_sales (id, date, amount, qty, names, created_by) values (gen_random_uuid(), ${bd}, 10, 1, 'Yağ', $1)`, [U.agentA]);
    await c.query("set session_replication_role = origin");
    const t = (await c.query(`select private.ruqya_day_report('az', ${bd}) a, private.ruqya_day_report('ru', ${bd}) r`)).rows[0];
    check(/hesabatı: yazıldı 2, seans 1, ləğv 1$/.test(t.a), "az: no product part: " + t.a);
    check(/: записано 2, сеансов 1, отмен 1$/.test(t.r), "ru: no product part: " + t.r);
    const n = (await c.query("select count(*)::int n from public.product_sales")).rows[0].n;
    check(n === 1, "the product sales are kept: " + n);
    const rt = (await c.query("select has_function_privilege('authenticated','private.ruqya_day_report(text,date)','execute') a, has_function_privilege('anon','private.ruqya_day_report(text,date)','execute') b, (select prosecdef from pg_proc where proname = 'ruqya_day_report') d")).rows[0];
    check(!rt.a && !rt.b && rt.d, "rights as before: " + JSON.stringify(rt));
    if (!process.env.RED) {
      await c.query(SQL("rollback-2026-12-report-no-kassa.sql"));
      const b = (await c.query(`select private.ruqya_day_report('az', ${bd}) a`)).rows[0].a;
      check(/satış 1 ədəd — 10 ₼$/.test(b), "the rollback brings back the old text: " + b);
    }
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
