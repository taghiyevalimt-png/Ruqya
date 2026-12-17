// 06.12 (owner): «действия писалось максимально подробно». sql/2026-12-audit-detail.sql: a changed booking's journal
// line also keeps its time and specialist (before: only name and day), a catalog product its name, a registration its phone,
// even when that field was not changed. On a copy of the database: before the migration the time is missing, after it the
// line has it; what changed is still there; the rollback brings back the old context.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const ID = "c0000000-0000-4000-8000-000000000003";
module.exports = async () => {
  const pg = await start(54392); let c;
  try {
    c = await build(pg, "auditdetail", { after: require("../dbcopy").upTo("2026-12-edit-grants.sql") });   // 17.12: the copy now includes audit-detail; this test starts before it
    const change = async (note) => {
      await c.query("begin"); await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.owner, role: "authenticated" })]);
      const r = await c.query("update public.appts set note = $2 where id = $1", [ID, note]); await c.query("commit");
      check(r.rowCount === 1, "the admin changed the note");
      return (await c.query("select uid::text, old, new from public.audit_log where tbl = 'appts' and op = 'UPDATE' and row_id = $1 order by id desc limit 1", [ID])).rows[0];
    };
    const row = (await c.query("select time, reader_id::text r from public.appts where id = $1", [ID])).rows[0];
    let j = await change("bir");
    check(j && !("time" in j.new) && !("reader_id" in j.new), "before: no time or specialist in the line: " + JSON.stringify(j && j.new));
    await c.query(SQL("2026-12-audit-detail.sql"));
    await c.query(SQL("2026-12-audit-detail.sql"));   // safe twice
    j = await change("iki");
    check(j.uid === U.owner, "who did it is kept");
    check(j.new.time === row.time && j.new.reader_id === row.r && j.old.time === row.time, "after: time and specialist are in the line: " + JSON.stringify(j.new));
    check(j.old.note === "bir" && j.new.note === "iki" && "name" in j.new && "date" in j.new, "the change and the name/day are still there");
    check(!("phone" in j.new) && !("price" in j.new), "unchanged fields other than the context are not written");
    const p = (await c.query("select id::text from public.products limit 1")).rows[0];
    if (p) { await c.query("update public.products set sort = coalesce(sort, 0) + 1 where id = $1", [p.id]);
      const pj = (await c.query("select new from public.audit_log where tbl = 'products' and op = 'UPDATE' order by id desc limit 1")).rows[0];
      check(pj && "name" in pj.new, "a reordered product keeps its name: " + JSON.stringify(pj && pj.new)); }
    const g = await c.query("select has_function_privilege('authenticated', 'public.ruqya_audit()', 'execute') a");
    check(!g.rows[0].a, "the journal function is still not callable by users");
    await c.query(SQL("rollback-2026-12-audit-detail.sql"));
    j = await change("üç");
    check(!("time" in j.new), "after the rollback: as before");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
