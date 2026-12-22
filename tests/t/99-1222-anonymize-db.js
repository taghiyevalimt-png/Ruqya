// 22.12 (copy of the database): deleting a patient's data also cleans the journal of a booking typed over with another
// patient — only the deleted patient's side; big «edit_grants» settings fit; the rollback brings the old behaviour back.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54394); let c;
  try {
    c = await build(pg, "anontyped");
    const as = async (uid, q, a) => { await c.query("begin"); try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: "authenticated" })]); const r = await c.query(q, a); await c.query("commit"); return r.rows; } catch (e) { await c.query("rollback"); throw e; } };
    const run = async (n, ph) => {
      const A = "c100000" + n + "-0000-4000-8000-000000000001", B = "c100000" + n + "-0000-4000-8000-000000000002";
      const I = "insert into appts(id,reader_id,date,time,name,phone,note,price,share) values($1,$2,current_date+$3::int,'10:00','Xatirə',$4,'gizli qeyd',0,0)";
      await as(U.owner, I, [A, R.ali, 5 + 10 * n, ph]); await as(U.owner, I, [B, R.ali, 6 + 10 * n, ph]);
      await as(U.owner, "update appts set time='11:00' where id=$1", [A]);
      await as(U.owner, "update appts set name='Yusif',phone='0559998877',note='' where id=$1", [A]);
      await as(U.owner, "update appts set time='12:00' where id=$1", [A]);
      await as(U.owner, "select ruqya_anonymize(ruqya_pkey($1,'Xatirə'))", [ph]);
      const l = (await c.query("select old, new from audit_log where row_id = $1", [A])).rows.map((x) => JSON.stringify(x));
      return { left: l.filter((x) => /Xatir|gizli qeyd/.test(x) || x.includes(ph)).length, yusif: l.filter((x) => /Yusif/.test(x)).length,
        live: (await c.query("select name from appts where id = $1", [A])).rows[0].name };
    };
    let a = await run(1, "0501112233");
    check(a.left === 0, "nothing of the deleted patient is left in the journal: " + JSON.stringify(a));
    check(a.yusif === 2 && a.live === "Yusif", "the other patient is untouched: " + JSON.stringify(a));
    const acl = async () => (await c.query("select has_function_privilege('anon','public.ruqya_anonymize(text)','execute') a, has_function_privilege('authenticated','public.ruqya_anonymize(text)','execute') b")).rows[0];
    check(!(await acl()).a && (await acl()).b, "rights as before");
    let refused = false; try { await as(U.agentA, "select ruqya_anonymize('p501112233|x')"); } catch (e) { refused = e.code === "42501"; }
    check(refused, "an agent is refused");
    const big = JSON.stringify(Object.fromEntries([...Array(25)].map((_, i) => ["k" + i, [...Array(25)].map((_, j) => "a0000000-0000-4000-8000-0000000" + (10000 + i * 100 + j))])));
    const put = () => c.query("insert into app_settings(id,value) values('edit_grants',$1) on conflict (id) do update set value = excluded.value", [big]);
    await put(); await c.query("delete from app_settings where id='edit_grants'");
    await c.query(SQL("2026-12-22-anonymize-typed-over.sql"));   // twice does no harm
    await c.query(SQL("rollback-2026-12-22-anonymize-typed-over.sql"));
    a = await run(2, "0501112244"); check(a.left > 0, "the old function left the name there (the rollback works, the test sees the fault)");
    let code = ""; try { await put(); } catch (e) { code = e.code; } check(code === "23514", "the old limit refused it: " + code);
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
