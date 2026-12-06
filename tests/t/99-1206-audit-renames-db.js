// 06.12 (owner): renamed bookings in the journal's block. sql/2026-12-audit-renames.sql: audit_log.renamed (stored,
// generated) is true exactly when a booking's patient name or phone was changed; lines already kept get it too; the
// journal line of a changed booking also keeps the phone. On a copy of the database, with the earlier 06.12 migrations;
// rights, restore and the rollback.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const ID = "c0000000-0000-4000-8000-000000000003";
module.exports = async () => {
  const pg = await start(54394); let c;
  try {
    c = await build(pg, "auditrenames");
    await c.query(SQL("2026-12-audit-detail.sql")); await c.query(SQL("2026-12-audit-moves.sql"));
    const run = async (sql, args) => { await c.query("begin"); await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.owner, role: "authenticated" })]);
      const r = await c.query(sql, args); await c.query("commit"); return r; };
    await run("update public.appts set name = name || ' A' where id = $1", [ID]);   // kept before the migration
    await c.query(SQL("2026-12-audit-renames.sql")); await c.query(SQL("2026-12-audit-renames.sql"));
    const last = async () => (await c.query("select new, moved, renamed from public.audit_log where tbl = 'appts' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    const first = (await c.query("select renamed from public.audit_log where tbl = 'appts' and op = 'UPDATE' and row_id = $1 order by id limit 1", [ID])).rows[0];
    check(first.renamed === true, "the line kept before is marked too");
    await run("update public.appts set name = 'Günel' where id = $1", [ID]); let j = await last();
    check(j.renamed === true && j.moved === false, "a new name → renamed");
    check("phone" in j.new, "the line keeps the phone now: " + JSON.stringify(j.new));
    await run("update public.appts set phone = '055 000 00 01' where id = $1", [ID]); j = await last();
    check(j.renamed === true, "a new phone → renamed");
    await run("update public.appts set date = date + 1 where id = $1", [ID]); j = await last();
    check(j.renamed === false && j.moved === true, "a move only → moved, not renamed");
    await run("update public.appts set note = 'n' where id = $1", [ID]); j = await last();
    check(j.renamed === false && j.moved === false, "a note → neither");
    const other = (await c.query("select bool_or(renamed) r from public.audit_log where op <> 'UPDATE' or tbl <> 'appts'")).rows[0];
    check(!other.r, "other lines are never renamed");
    let r = await as(c, "admin2", "select count(*)::int n from public.audit_log where renamed"); check(r.ok && r.rows[0].n >= 3, "an admin reads them");
    r = await as(c, "agentA", "select count(*)::int n from public.audit_log where renamed"); check(!r.ok || r.rows[0].n === 0, "an agent reads none");
    await run("delete from public.appts where id = $1", [ID]);
    const d = (await c.query("select id from public.audit_log where op = 'DELETE' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    check((await run("select public.ruqya_restore($1) r", [d.id])).rows[0].r === "ok", "restore works");
    const g = await c.query("select has_function_privilege('authenticated', 'public.ruqya_audit()', 'execute') a");
    check(!g.rows[0].a, "the journal function is not callable by users");
    await c.query(SQL("rollback-2026-12-audit-renames.sql"));
    const col = (await c.query("select count(*)::int n from information_schema.columns where table_name = 'audit_log' and column_name = 'renamed'")).rows[0].n;
    check(col === 0, "rollback removes the column");
    await run("update public.appts set note = 'm' where id = $1", [ID]);
    const lj = (await c.query("select new from public.audit_log where tbl = 'appts' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    check(!("phone" in lj.new) && "time" in lj.new, "after the rollback: the context as before (no phone, time kept)");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
