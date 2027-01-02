// 02.01.2027: .github/workflows/audit-probe.yml asks, as nobody, for every table of the database — registrations, blocked_phones, notes,
// note_folders, app_settings (and five more) were not asked for. Every table a visitor might find must be in it, and on the copy of the
// database a visitor without a sign-in is refused on each. The probe stays read-only and prints counts only.
const fs = require("fs"), path = require("path"), { check } = require("../lib"), { start } = require("../localpg"), { build, as } = require("../dbcopy");
module.exports = async () => {
  const y = fs.readFileSync(path.join(__dirname, "..", "..", ".github", "workflows", "audit-probe.yml"), "utf8"), m = /for t in ([^;]+); do/.exec(y);
  check(m, "the list of tables"); const asked = m[1].replace(/\\\n/g, " ").split(/\s+/).filter(Boolean);
  check(!/-X (PATCH|PUT|DELETE)|rest\/v1\/\$t"[^\n]*(-d|-X)/.test(y), "no write to a table");
  const pg = await start(), c = await build(pg, "r7probe");
  try {
    const t = (await c.query("select table_name t from information_schema.tables where table_schema='public' order by 1")).rows.map((r) => r.t);
    const miss = t.filter((x) => !asked.includes(x)); check(!miss.length, "the probe does not ask for: " + miss.join(", "));
    const gone = asked.filter((x) => !t.includes(x)); check(!gone.length, "no such table: " + gone.join(", "));
    for (const x of t) { const r = await as(c, "anon", "select * from public." + x + " limit 5"); check(!r.ok && r.code === "42501", "a visitor is refused on " + x + ": " + JSON.stringify(r).slice(0, 120)); }
  } finally { await c.end(); await pg.stop(); }
};
