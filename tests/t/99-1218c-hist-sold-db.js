// 18.12 (round 6): the patient card's older visits (ruqya_hist_visits) showed a «Satış edildi» booking (status cancel +
// follow 3) as a plain visit — the function turned it into 'wait' and said nothing more, so the ✅✅✅ mark was lost.
// sql/2026-12-18-hist-visits-sold.sql adds a column «sold»: true for such rows only; status stays 'wait' (a visit, owner
// 17.12) so installed app versions keep working. Rights unchanged: anon refused, a specialist sees only own column.
// Then rollback (old shape back), migration twice (dry run), rights the same.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54398); let c;
  try {
    c = await build(pg, "histsold1218c");
    const ins = "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, follow, note) values ($1,$2,current_date+$3::int,'10:00',90,$4,$5,0,0,$6,$7,'')";
    const ALI = "b0000000-0000-4000-8000-000000000001", ILK = "b0000000-0000-4000-8000-000000000002";
    await c.query("set session_replication_role = replica");
    await c.query(ins, ["c1000000-0000-4000-8000-000000000001", ALI, -200, "Satis Adam", "050 700 00 01", "cancel", 3]);   // sold
    await c.query(ins, ["c1000000-0000-4000-8000-000000000002", ALI, -230, "Satis Adam", "050 700 00 01", "cancel", 2]);   // cancelled, ✅✅
    await c.query(ins, ["c1000000-0000-4000-8000-000000000003", ALI, -260, "Satis Adam", "050 700 00 01", "wait", 0]);     // visit
    await c.query(ins, ["c1000000-0000-4000-8000-000000000004", ILK, -210, "Satis Adam", "050 700 00 01", "cancel", 3]);   // sold, column İlkin
    await c.query(ins, ["c1000000-0000-4000-8000-000000000005", ALI, -240, "Satis Adam", "050 700 00 01", "noshow", 3]);   // «Gəlmədi» ✅✅✅ stays a no-show
    await c.query("set session_replication_role = origin");
    const q = "select id, status, sold from public.ruqya_hist_visits(public.ruqya_pkey('050 700 00 01', 'Satis Adam'), current_date - 30, current_date - 700) order by id";
    const want = { "1": ["wait", true], "2": ["cancel", false], "3": ["wait", false], "4": ["wait", true], "5": ["noshow", false] };
    const ok = (rows, ids) => rows.length === ids.length && rows.every((r) => { const w = want[r.id.slice(-1)]; return w && r.status === w[0] && r.sold === w[1] && ids.includes(r.id.slice(-1)); });
    const stepA = async (tag) => {
      const o = await as(c, "owner", q);
      check(o.ok && ok(o.rows, ["1", "2", "3", "4", "5"]), tag + ": owner gets the sold flag for the two sold rows only: " + (o.ok ? JSON.stringify(o.rows.map((r) => [r.id.slice(-1), r.status, r.sold])) : o.error));
      const s = await as(c, "spec", q);
      check(s.ok && ok(s.rows, ["1", "2", "3", "5"]), tag + ": specialist sees only own column: " + (s.ok ? JSON.stringify(s.rows.map((r) => r.id.slice(-1))) : s.error));
      const a = await as(c, "anon", q);
      check(!a.ok && /permission denied/.test(a.error), tag + ": anon is refused: " + (a.ok ? a.rowCount + " rows" : a.error));
      const pd = await as(c, "pending", q);
      check(pd.ok && pd.rowCount === 0, tag + ": a role-less account sees nothing: " + (pd.ok ? pd.rowCount : pd.error));
      const acl = await c.query("select p.prosecdef, p.proconfig, p.proacl::text acl from pg_proc p where p.oid = 'public.ruqya_hist_visits(text,date,date)'::regprocedure");
      const r = acl.rows[0];
      check(!r.prosecdef && JSON.stringify(r.proconfig) === '["search_path=public"]' && /authenticated=X/.test(r.acl) && !/anon=/.test(r.acl) && !/(^|[{,])=X/.test(r.acl),
        tag + ": invoker rights, search_path, grants as before: " + JSON.stringify(r));
    };
    await stepA("new");
    // installed app versions read the old columns by name: still there, same order and types
    const cols = await c.query("select pg_get_function_result('public.ruqya_hist_visits(text,date,date)'::regprocedure) r");
    check(cols.rows[0].r === "TABLE(id uuid, reader_id uuid, date date, name text, phone text, status text, created_by uuid, sold boolean)", "result columns: " + cols.rows[0].r);
    // rollback: the old function (no «sold»), then the migration twice
    await c.query(SQL("rollback-2026-12-18-hist-visits-sold.sql"));
    const back = await as(c, "owner", "select * from public.ruqya_hist_visits(public.ruqya_pkey('050 700 00 01', 'Satis Adam'), current_date - 30, current_date - 700)");
    check(back.ok && back.rowCount === 5 && !("sold" in back.rows[0]), "rollback: the old shape is back: " + (back.ok ? Object.keys(back.rows[0] || {}).join(",") : back.error));
    const ba = await as(c, "anon", "select 1 from public.ruqya_hist_visits('x', current_date, current_date - 1)");
    check(!ba.ok, "rollback: anon still refused");
    await c.query("begin"); await c.query(SQL("2026-12-18-hist-visits-sold.sql")); await c.query("rollback");   // dry run
    await c.query("begin"); await c.query(SQL("2026-12-18-hist-visits-sold.sql")); await c.query("rollback");   // dry run again
    await c.query(SQL("2026-12-18-hist-visits-sold.sql")); await c.query(SQL("2026-12-18-hist-visits-sold.sql"));
    await stepA("applied twice");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
