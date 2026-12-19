// 19.12 (c8, code size for old phones): the main script is parsed on every start, and old WebViews keep no code cache —
// on a 1 GB phone every dead kilobyte costs start time. On 19.12 these were removed (behaviour unchanged):
//   - data-act handlers that no markup can produce any more (goto, only, del-break — the markup uses del-breaks —,
//     st-week, st-all, st-day, st-month, st-copy) and what only they used (statCopyText / statText / ST_KINDS /
//     dayRange / ST_DAYS / writerText / txtTable / clen), the unused COLW_* / HOUR_STEPS constants;
//   - ~580 Russian texts of the RUD dictionary that no L() call can ask for (the old Kassa, the old Friday–Thursday
//     week texts, old HTML pieces); L() is only called with a literal, a table of literals or a service name;
//   - CSS rules of ~50 classes that no markup or script names (old Kassa, old week strip, old view switch …).
// This test keeps it so (static, acorn only):
//   1) every act==="x" branch of the click handler has markup that can produce data-act="x";
//   2) every RUD key is a string literal somewhere in the script outside the dictionary (so L() can reach it)
//      or a service name kept in the database (KEEP);
//   3) every class of the main stylesheet is named somewhere outside the CSS (markup, script, prefix like "sw-").
const fs = require("fs"), path = require("path"), acorn = require("acorn"), walk = require("acorn-walk");
const { check } = require("../lib");
const KEEP = new Set(["Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel", "Psixoloq"]);   // services seen in appts.service

module.exports = async () => {
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const src = scripts[scripts.length - 1];
  const ast = acorn.parse(src, { ecmaVersion: 5 });
  let obj = null;
  walk.simple(ast, { VariableDeclarator(n) { if (n.id.name === "RUD") obj = n.init.consequent; } });
  check(obj && obj.type === "ObjectExpression", "RUD dictionary found");
  const noRud = src.slice(0, obj.start) + src.slice(obj.end);
  const outside = html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, "") + scripts.slice(0, -1).join("\n");

  // 1) handlers without markup
  const acts = new Set([...noRud.matchAll(/\bact\s*===\s*"([\w-]+)"/g)].map((m) => m[1]));
  const mk = new Set();
  for (const m of (noRud + outside).matchAll(/data-act=\\?"([\w-]+)\\?"/g)) mk.add(m[1]);
  for (const m of noRud.matchAll(/(?:statNav|lookSeg)\("([\w-]+)"/g)) mk.add(m[1]);           // data-act="'+act+'"
  for (const m of noRud.matchAll(/\?'([\w-]+)':'([\w-]+)'/g)) { mk.add(m[1]); mk.add(m[2]); }   // data-act="'+(c?'a':'b')+'"
  const orphan = [...acts].filter((a) => !mk.has(a));
  check(!orphan.length, "click handlers that no markup can reach: " + orphan.join(", "));

  // 2) dictionary keys L() can never ask for
  const lits = new Set();
  walk.full(ast, (n) => { if (n.type === "Literal" && typeof n.value === "string" && !(n.start >= obj.start && n.end <= obj.end)) lits.add(n.value); });
  const deadKeys = obj.properties.map((p) => p.key.value).filter((k) => !lits.has(k) && !KEEP.has(k));
  check(!deadKeys.length, deadKeys.length + " RUD keys no L() call can reach, e.g. " + deadKeys.slice(0, 5).map((k) => JSON.stringify(k.slice(0, 60))).join(", "));
  // L() must keep taking only literals / table entries / service names, or (2) would be wrong
  const odd = [];
  walk.simple(ast, { CallExpression(n) { const a = n.arguments[0];
    if (n.callee.name === "L" && a && (a.type === "BinaryExpression" || a.type === "ConditionalExpression" || a.type === "TemplateLiteral")) odd.push(src.slice(n.start, n.end).slice(0, 60)); } });
  check(!odd.length, "L() with a built text (key unreachable by a literal): " + odd.join(" | "));

  // 3) CSS classes nobody names
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  const rest = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, "").replace(src.slice(obj.start, obj.end), "");
  const cls = new Set();
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{[^{}]*\}/g, "{}").matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) cls.add(m[1]);
  const word = (n) => new RegExp("(^|[^\\w-])" + n.replace(/-/g, "\\-") + "($|[^\\w-])");
  const deadCls = [...cls].filter((c) => !word(c).test(rest)).filter((c) => { const p = c.replace(/[^-]*$/, "");
    return !(p && (rest.includes('"' + p) || rest.includes("'" + p) || rest.includes(" " + p + "'") || rest.includes(" " + p + '"'))); });
  check(!deadCls.length, "CSS classes no markup or script uses: " + deadCls.join(" "));
};
