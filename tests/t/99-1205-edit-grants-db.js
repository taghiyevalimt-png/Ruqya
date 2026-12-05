// 05.12 (owner): «дать определенным специалистам и агентам менять сеансы, которые записали определенные специалисты и
// агенты — прям выбрать кто у кого может изменить». sql/2026-12-edit-grants.sql: row app_settings «edit_grants» and the
// guard ruqya_appt_owner() lets a chosen editor change (not delete) sessions of the chosen authors.
// On a copy of the database: before the migration agentB cannot change agentA's session (old rule) and the row is refused;
// after it an admin grants «agentB → agentA»: agentB changes and cancels, but cannot delete; agentA still cannot change
// agentB's sessions (no grant the other way); an agent cannot write the grants; the rollback closes it again.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
async function asKeep(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows, rowCount: r.rowCount };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message, code: e.code }; } }
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const A_OF_A = "c0000000-0000-4000-8000-000000000003", A_OF_B = "c0000000-0000-4000-8000-000000000001";
module.exports = async () => {
  const pg = await start(54391); let c;
  try {
    c = await build(pg, "editgrants");
    await c.query("alter table public.appts add column if not exists follow smallint, add column if not exists confirmed boolean");
    const grant = (who, g) => asKeep(c, who, "insert into public.app_settings (id, value) values ('edit_grants', '" + JSON.stringify({ g }) + "') on conflict (id) do update set value = excluded.value returning id");
    const change = (who, id, set) => as(c, who, "update public.appts set " + (set || "note = 'dəyişdi'") + " where id = '" + id + "'");
    // the live state before the change
    await c.query(SQL("rollback-2026-12-edit-grants.sql"));
    let r = await change("agentB", A_OF_A);
    check(!r.ok && /deyisir/.test(r.error), "before: agentB cannot change agentA's session: " + (r.ok ? r.rowCount : r.error));
    r = await grant("admin2", { [U.agentB]: [U.agentA] });
    check(!r.ok, "before: the row «edit_grants» is refused");
    // the migration
    await c.query(SQL("2026-12-edit-grants.sql"));
    r = await change("agentB", A_OF_A); check(!r.ok, "after, without a grant: still refused");
    r = await grant("agentA", { [U.agentA]: [U.agentB] }); check(!r.ok || r.rowCount === 0, "an agent cannot write the grants");
    r = await grant("admin2", { [U.agentB]: [U.agentA], [U.spec]: [U.agentB] }); check(r.ok && r.rowCount === 1, "an admin saves the grants: " + (r.ok ? r.rowCount : r.error));
    r = await as(c, "agentA", "select value from public.app_settings where id = 'edit_grants'"); check(r.ok && r.rows.length === 1, "everyone with a role reads them");
    r = await change("agentB", A_OF_A); check(r.ok && r.rowCount === 1, "agentB changes agentA's session: " + (r.ok ? r.rowCount : r.error));
    r = await change("agentB", A_OF_A, "time = '13:00'"); check(r.ok && r.rowCount === 1, "…moves it: " + (r.ok ? r.rowCount : r.error));
    r = await change("agentB", A_OF_A, "status = 'cancel'"); check(r.ok && r.rowCount === 1, "…cancels it: " + (r.ok ? r.rowCount : r.error));
    r = await as(c, "agentB", "delete from public.appts where id = '" + A_OF_A + "'"); check(!r.ok && /silir/.test(r.error), "…but cannot delete it: " + (r.ok ? r.rowCount : r.error));
    r = await change("agentA", A_OF_B); check(!r.ok, "no grant the other way: agentA cannot change agentB's session");
    r = await change("spec", A_OF_B); check(r.ok && r.rowCount === 1, "a specialist with a grant changes agentB's session in his column: " + (r.ok ? r.rowCount : r.error));
    const s = await c.query("select created_by::text b, note from public.appts where id = $1", [A_OF_B]);
    check(s.rows[0].b === U.agentB, "the author stays agentB (Yazdı statistics unchanged)");
    // a role taken away: the grant no longer works
    await c.query("update public.staff set role = null where id = $1", [U.agentB]);
    r = await change("agentB", A_OF_A, "note = 'x2'"); check(!r.ok || r.rowCount === 0, "without a role the grant does nothing");
    await c.query("update public.staff set role = 'agent' where id = $1", [U.agentB]);
    // rollback
    await c.query(SQL("rollback-2026-12-edit-grants.sql"));
    r = await change("agentB", A_OF_A, "note = 'x3'"); check(!r.ok, "after the rollback the grant is gone");
    const g = await c.query("select count(*)::int n from public.app_settings where id = 'edit_grants'"); check(g.rows[0].n === 0, "rollback removes the row");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
