// 29.11 (owner: «Не работают эти вещи»): «Kimlər görünsün» / «Qeydiyyat statistikasında göstərmə» were refused by the
// server (HTTP 400): app_settings allowed only the row «presets». sql/2026-11-reg-hide.sql allows «reg_hide» too.
// Here, on a copy of the database: without the migration the app's save is refused (the bug); with it an admin saves,
// an agent reads but cannot write, any other row is still refused; the rollback removes the row and the permission.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
// like as(), but the change stays (commit) — the next steps read what was saved
async function asKeep(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows, rowCount: r.rowCount };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message, code: e.code }; } }
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54383); let c;
  try {
    c = await build(pg, "reghide");
    const save = (who, ids) => asKeep(c, who, "insert into public.app_settings (id, value) values ('reg_hide', '" + JSON.stringify({ ids }) + "') on conflict (id) do update set value = excluded.value returning id");
    // as it was on the live database: refused
    await c.query(SQL("rollback-2026-11-reg-hide.sql"));
    let r = await save("admin2", ["x"]);
    check(!r.ok && /app_settings_id_check/.test(r.error), "without the migration the save is refused (the reported bug): " + (r.ok ? "ok" : r.error));
    // the migration
    await c.query(SQL("2026-11-reg-hide.sql"));
    r = await save("admin2", ["a", "b"]);
    check(r.ok && r.rowCount === 1, "an admin saves who is left out: " + (r.ok ? r.rowCount : r.error));
    r = await save("admin2", ["b"]); check(r.ok && r.rowCount === 1, "and changes it again (upsert)");
    r = await as(c, "agentA", "select value from public.app_settings where id = 'reg_hide'");
    const v = r.ok && r.rows[0] && (typeof r.rows[0].value === "string" ? JSON.parse(r.rows[0].value) : r.rows[0].value);
    check(v && JSON.stringify(v.ids) === '["b"]', "an agent reads the same choice: " + JSON.stringify(v) + " " + JSON.stringify(r).slice(0, 300));
    r = await save("agentA", []); check(!r.ok || r.rowCount === 0, "an agent cannot change it");
    r = await as(c, "spec", "update public.app_settings set value = '{\"ids\":[]}' where id = 'reg_hide'"); check(r.ok && r.rowCount === 0, "a specialist changes nothing");
    r = await as(c, "pending", "select 1 from public.app_settings where id = 'reg_hide'"); check(r.ok && r.rows.length === 0, "a person without a role reads nothing");
    r = await as(c, "admin2", "insert into public.app_settings (id, value) values ('other', '{}')"); check(!r.ok, "any other row is still refused");
    r = await as(c, "admin2", "update public.app_settings set value = '[1]' where id = 'reg_hide'"); check(!r.ok, "the value must be an object");
    const j = await c.query("select count(*)::int n from public.audit_log where tbl = 'app_settings'"); check(j.rows[0].n >= 2, "the change is in the journal: " + j.rows[0].n);
    // rollback
    await c.query(SQL("rollback-2026-11-reg-hide.sql"));
    const g = await c.query("select count(*)::int n from public.app_settings where id = 'reg_hide'"); check(g.rows[0].n === 0, "rollback removes the row");
    r = await save("admin2", ["x"]); check(!r.ok, "and the row is refused again");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
