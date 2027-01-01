// 01.01.2027: the nightly copy's post-schema.sql (scripts/backup-post-schema-gen.sql) wrote «grant insert, update (name) on table …»: in SQL
// the column belongs to UPDATE only, so INSERT was given on the whole table. First met with note_folders / notes (INSERT and UPDATE on the
// same column): the restored copy differed from the source, every nightly copy would have been UNVERIFIED. Here, as in backup.yml: a target
// whose default privileges gave everybody everything gets post-schema.sql, and its fingerprint must equal the source's.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build } = require("../dbcopy"), { check } = require("../lib");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "scripts", f), "utf8");
module.exports = async () => {
  const pg = await start(54396); let c;
  try {
    c = await build(pg, "r7postschema");
    // the hardest case besides the notes: several rights on one column, a name that needs quotes
    await c.query(`create table public."R7 x" (id int, "Ad soyad" text); revoke all on public."R7 x" from public, anon, authenticated, service_role;
      grant select ("Ad soyad"), insert ("Ad soyad"), update ("Ad soyad"), references (id) on public."R7 x" to authenticated`);
    const print = async () => Object.fromEntries((await c.query({ text: read("backup-structure.sql"), rowMode: "array" })).rows);
    const post = (await c.query({ text: read("backup-post-schema-gen.sql"), rowMode: "array" })).rows.map((r) => r[0]).join("\n");
    const was = await print();
    await c.query(`grant all on all tables in schema public to anon, authenticated, service_role; grant all on all functions in schema public to anon, authenticated, service_role;
      grant all on all functions in schema private to anon, authenticated, service_role`);
    check((await print()).table_grants !== was.table_grants, "the target starts wider than the source");
    await c.query(post); const now = await print();
    const bad = Object.keys(was).filter((k) => was[k] !== now[k]);
    check(!bad.length, "after post-schema.sql the rights are the source's, different: " + bad.join(", "));
    const wide = (await c.query(`select t from unnest(array['notes','note_folders']) t where has_table_privilege('authenticated', 'public.' || t, 'INSERT')`)).rows.map((r) => r.t);
    check(!wide.length, "no table-wide INSERT on " + wide.join(", "));
    await c.query(post); check((await print()).column_grants === was.column_grants, "a second run changes nothing");
  } finally { if (c) await c.end(); await pg.stop(); }
};
