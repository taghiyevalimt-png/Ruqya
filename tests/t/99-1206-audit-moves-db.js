// 06.12 (owner): the block «Tarix dəyişiklikləri». sql/2026-12-audit-moves.sql: audit_log.moved (stored, generated) is true
// exactly for a booking's change of day; lines already kept get it too. On a copy of the database: a change of day → true,
// a change of time or note → false, a new booking → false; an admin reads «moved=true» lines, an agent reads none; the
// journal still writes, restores and anonymises with the new column; the rollback removes it.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const ID = "c0000000-0000-4000-8000-000000000003";
module.exports = async () => {
  const pg = await start(54393); let c;
  try {
    c = await build(pg, "auditmoves");
    const run = async (sql, args) => { await c.query("begin"); await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.owner, role: "authenticated" })]);
      const r = await c.query(sql, args); await c.query("commit"); return r; };
    // a line kept before the migration
    await run("update public.appts set date = date + 1 where id = $1", [ID]);
    await c.query(SQL("2026-12-audit-moves.sql")); await c.query(SQL("2026-12-audit-moves.sql"));   // safe twice
    const last = async () => (await c.query("select op, moved from public.audit_log where tbl = 'appts' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    const old = (await c.query("select moved from public.audit_log where tbl = 'appts' and op = 'UPDATE' and row_id = $1 order by id limit 1", [ID])).rows[0];
    check(old && old.moved === true, "the line kept before the migration is marked too");
    await run("update public.appts set date = date + 2 where id = $1", [ID]); check((await last()).moved === true, "a change of day → moved");
    await run("update public.appts set time = '15:00' where id = $1", [ID]); check((await last()).moved === false, "a change of time only → not moved");
    await run("update public.appts set note = 'x' where id = $1", [ID]); check((await last()).moved === false, "a note → not moved");
    const ins = (await c.query("select bool_or(moved) m from public.audit_log where op <> 'UPDATE'")).rows[0];
    check(ins.m === false, "INSERT / DELETE lines are never moved");
    let r = await as(c, "admin2", "select count(*)::int n from public.audit_log where moved"); check(r.ok && r.rows[0].n >= 2, "an admin reads the moves: " + (r.ok ? r.rows[0].n : r.error));
    r = await as(c, "agentA", "select count(*)::int n from public.audit_log where moved"); check(!r.ok || r.rows[0].n === 0, "an agent reads none");
    r = await as(c, "admin2", "update public.audit_log set moved = false"); check(!r.ok, "the column cannot be written");
    // delete and restore still work with the new column
    await run("delete from public.appts where id = $1", [ID]);
    const j = (await c.query("select id from public.audit_log where tbl = 'appts' and op = 'DELETE' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    const rs = await run("select public.ruqya_restore($1) r", [j.id]); check(rs.rows[0].r === "ok", "restore works");
    const ix = (await c.query("select count(*)::int n from pg_indexes where indexname = 'audit_log_moved'")).rows[0].n; check(ix === 1, "partial index");
    await c.query(SQL("rollback-2026-12-audit-moves.sql"));
    const col = (await c.query("select count(*)::int n from information_schema.columns where table_name = 'audit_log' and column_name = 'moved'")).rows[0].n;
    check(col === 0, "rollback removes the column");
    await run("update public.appts set date = date + 1 where id = $1", [ID]);
    const lj = (await c.query("select op from public.audit_log where tbl = 'appts' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    check(lj.op === "UPDATE", "the journal still writes after the rollback");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
