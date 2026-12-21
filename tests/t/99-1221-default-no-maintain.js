// 21.12: a new table in public must not give authenticated MAINTAIN (VACUUM / LOCK / REINDEX…).
// sql/2026-12-21-default-no-maintain.sql changes the default privileges of postgres in public.
// On a copy of the database: before the migration a new table gets MAINTAIN for authenticated; after it the new table
// has only SELECT, INSERT, UPDATE, DELETE (nothing for anon), products / product_shares / service_shares (22.11) lose
// MAINTAIN, no public table has MAINTAIN for authenticated or anon, and the rollback gives MAINTAIN back.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const MIG = "2026-12-21-default-no-maintain.sql";
module.exports = async () => {
  const pg = await start(54393); let c;
  try {
    c = await build(pg, "nomaintain");
    const rights = async (t) => (await c.query(
      "select string_agg(p, ',' order by p) r from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) p " +
      "where has_table_privilege('authenticated', $1, p)", [t])).rows[0].r;
    const anon = async (t) => (await c.query("select has_table_privilege('anon', $1, 'SELECT,MAINTAIN') a", [t])).rows[0].a;
    const fresh = async (n) => { await c.query("set role postgres"); await c.query("create table public." + n + " (id int)"); await c.query("reset role"); return "public." + n; };
    // the live state before the change
    await c.query(SQL("rollback-2026-12-21-default-no-maintain.sql"));
    let t = await fresh("t_before");
    check(/MAINTAIN/.test(await rights(t)), "before: a new table gets MAINTAIN for authenticated: " + await rights(t));
    for (const x of ["products", "product_shares", "service_shares"])
      check(/MAINTAIN/.test(await rights("public." + x)), "before: " + x + " has MAINTAIN for authenticated (as on the live base)");
    // the migration
    await c.query(SQL(MIG));
    t = await fresh("t_after");
    check(await rights(t) === "DELETE,INSERT,SELECT,UPDATE", "after: a new table has only SELECT/INSERT/UPDATE/DELETE: " + await rights(t));
    check(!(await anon(t)), "after: anon has nothing on a new table");
    const bad = (await c.query("select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' " +
      "and c.relkind in ('r','p','v','m') and (has_table_privilege('authenticated', c.oid, 'MAINTAIN') or has_table_privilege('anon', c.oid, 'MAINTAIN')) " +
      "and c.relname not like 't\\_%'")).rows.map((r) => r.relname);
    check(!bad.length, "no existing public table has MAINTAIN for authenticated/anon: " + bad.join(", "));
    // running it twice does no harm
    await c.query(SQL(MIG));
    // the rollback
    await c.query(SQL("rollback-2026-12-21-default-no-maintain.sql"));
    t = await fresh("t_rollback");
    check(/MAINTAIN/.test(await rights(t)), "rollback: MAINTAIN is back for new tables");
    check(/MAINTAIN/.test(await rights("public.products")), "rollback: MAINTAIN is back on products");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
