// 01.12 (errors that may come): a column's name is tidied like an account's name (sql/2026-12-reader-name.sql), so a
// specialist chosen for a column typed with two spaces / a no-break space / a decomposed letter stays linked to it.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54400); let c;
  try {
    c = await build(pg, "rdname");
    await c.query(SQL(process.env.RED ? "rollback-2026-12-reader-name.sql" : "2026-12-reader-name.sql"));   // RED=1: before the fix
    const id = "b0000000-0000-4000-8000-0000000000f1", typed = " Əli  Həsənov  ", decomposed = "Loğman";   // ğ as g + U+0306
    let r = await as(c, "owner", "insert into public.readers (id, name) values ($1, $2) returning name", [id, typed]);
    check(r.ok, "the owner adds the column: " + (r.ok ? "ok" : r.error));
    await c.query("insert into public.readers (id, name) values ($1, $2)", [id, typed]).catch(() => {});
    const stored = (await c.query("select name from public.readers where id = $1", [id])).rows[0];
    check(stored && stored.name === "Əli Həsənov", "stored tidy (one space, no ends, no no-break space): " + JSON.stringify(stored));
    // a specialist account chosen for it (the app sends the column's name) is linked
    const sid = "c0000000-0000-4000-8000-0000000000f1";
    await c.query("insert into public.staff (id, name, role) values ($1, $2, 'specialist')", [sid, stored.name]);
    const ln = (await c.query("select count(*)::int n from private.ruqya_readers_of($1) x where x = $2", [sid, id])).rows[0].n;
    check(ln === 1, "the specialist is linked to the column");
    await c.query("update public.readers set name = $2 where id = $1", [id, decomposed]);
    const nf = (await c.query("select name, name = normalize(name, NFC) ok from public.readers where id = $1", [id])).rows[0];
    check(nf.ok && nf.name === "Loğman", "a decomposed letter is joined (NFC): " + JSON.stringify(nf));
    const e = await c.query("update public.readers set name = '  ' where id = $1", [id]).then(() => null, (x) => x.message);
    check(/Adi yazin/.test(e || ""), "a name of spaces only is refused: " + e);
    const rt = (await c.query("select has_function_privilege('authenticated','public.ruqya_reader_name()','execute') a")).rows[0];
    check(!rt.a, "nobody calls the trigger function directly");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
