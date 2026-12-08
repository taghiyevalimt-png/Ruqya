// 08.12 (owner, queue item 2): «İş qrafiki» in app_settings, row «work» (sql/2026-12-work.sql). On a copy of the database:
// before the migration the row is refused; after it an admin saves the schedules, an agent and a specialist cannot,
// everyone with a role reads them; the rollback removes the row and refuses it again.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
async function asKeep(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows, rowCount: r.rowCount };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message, code: e.code }; } }
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54392); let c;
  try {
    c = await build(pg, "work");
    const put = (who, v) => asKeep(c, who, "insert into public.app_settings (id, value) values ('work', '" + JSON.stringify(v) + "') on conflict (id) do update set value = excluded.value returning id");
    const V = { r: { "b0000000-0000-4000-8000-000000000001": { 1: ["10:00", "20:00"], 2: ["12:00", "18:00"] } } };
    await c.query(SQL("rollback-2026-12-work.sql"));
    let r = await put("admin2", V); check(!r.ok && /app_settings_id_check/.test(r.error), "before: the row «work» is refused: " + (r.ok ? r.rowCount : r.error));
    // dry run of the migration in a transaction rolled back, then for real
    await c.query("begin"); await c.query(SQL("2026-12-work.sql")); await c.query("rollback");
    await c.query(SQL("2026-12-work.sql"));
    r = await put("agentA", V); check(!r.ok || r.rowCount === 0, "an agent cannot write the schedules");
    r = await put("spec", V); check(!r.ok || r.rowCount === 0, "a specialist cannot write the schedules");
    r = await put("admin2", V); check(r.ok && r.rowCount === 1, "an admin saves them: " + (r.ok ? r.rowCount : r.error));
    for (const who of ["agentA", "spec"]) { r = await as(c, who, "select value from public.app_settings where id = 'work'"); check(r.ok && r.rows.length === 1 && r.rows[0].value.r, who + " reads them"); }
    r = await put("admin2", { r: {} }); check(r.ok && r.rowCount === 1, "an admin changes them again");
    await c.query(SQL("rollback-2026-12-work.sql"));
    r = await c.query("select count(*)::int n from public.app_settings where id = 'work'"); check(r.rows[0].n === 0, "the rollback removes the row");
    r = await put("admin2", V); check(!r.ok, "after the rollback: refused again");
    await c.query(SQL("2026-12-work.sql"));
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
