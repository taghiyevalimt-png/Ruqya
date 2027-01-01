// 01.01.2027 «Qeydlər» — text only. The filter of the app (NT_EMO / ntClean / ntName in index.html) and the rule of the database
// (ruqya_note_rules) are compared sign by sign over the whole of Unicode: what the app lets through the database takes, otherwise a
// person could not save his note. Then a table of texts: emoji of every kind go away, the Quran marks and the letters stay.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as } = require("../dbcopy"), { check } = require("../lib");
const ROOT = path.join(__dirname, "..", "..");
const KEEP = ["Gözdəymə ƏəĞğİıÖöŞşÜüÇç", "Съешь ещё этих мягких булок", "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ۝١ ۞ ۩ ﷽ ﷺ ﷻ ﴿قُلْ﴾", "ۖ ۗ ۘ ۙ ۚ ۛ ۜ ۟ ۠ ۡ ۢ ۣ ۤ ۥ ۦ ۧ ۨ ۪ ۫ ۬ ۭ ـٰ ٓ ٔ ٕ ࣰ ࣱ ࣲ",
  "می‌خواهم پچژگ ه‍ ۱۲۳", "№ 1, 2: «a» “b” ‘c’ — – … 3×5 © ® ™ °", "\n\n  əvvəl\tsonra\n\n\n   son", "a < b & \"c\" 'd' \\ $& %", "# * 0123456789", "→ ↔ ‼ ℹ", "\u{1EE00}\u{20000}"];
const DROP = { "a😀b": "ab", "👨‍👩‍👧‍👦x": "x", "👋🏽👋🏿": "", "🇦🇿": "", "🏴\u{E0067}\u{E0062}\u{E007F}": "", "1️⃣ #️⃣": "1 #", "❤️❤": "", "❤️‍🔥": "", "🙂‍↔️": "", "☪☪️☪︎": "", "⭐🌙✨✅☎⌚⏰▶️": "", "🫩🫆🪾🫪\u{1F6D8}\u{1FACD}": "",
  "©️‼️↔️Ⓜ️": "", "🅰🈁㊗〰": "", "\uFFFC": "", "قُلْ 📖 هُوَ": "قُلْ  هُوَ", "a\uD83Db": "ab", "a\r\nb\rc\u2028d": "a\nb\nc\nd", "a\u0000\u0007b": "ab" };
const BLANK = [" ", "\u00A0\u3000", "\u200B\u200D", "\u2800\u3164", "\uFEFF\u2060", "👨‍👩‍👧"];
module.exports = async () => {
  const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").split("\n").filter((l) => /^(var NT_(EMO|EMOS|INV)=|function nt(Clean|Name)\()/.test(l)).join("\n");
  const A = new Function("var V='';function val(){return V.trim()}\n" + src + "\nreturn{clean:ntClean,name:function(s){V=s;return ntName('x')}}")();
  for (const s of KEEP) check(A.clean(s) === s, "the text stays as it is: " + JSON.stringify(s.slice(0, 30)));
  for (const s in DROP) check(A.clean(s) === DROP[s], "taken out: " + JSON.stringify(s) + " → " + JSON.stringify(A.clean(s)));
  for (const s of BLANK) check(A.name(s) === "", "not a name: " + JSON.stringify(s));
  const rgi = /^\p{RGI_Emoji}$/v, left = [];
  for (let i = 0x80; i < 0x20000; i++) { if (i >= 0xd800 && i < 0xe000) continue; const c = String.fromCodePoint(i); for (const v of [c, c + "\uFE0F", c + "\u{1F3FD}"]) if (rgi.test(v) && A.clean(v)) left.push(v); }
  check(!left.length, "no emoji known to this Unicode gets through: " + left.join(" "));
  const pg = await start(54371); let c;
  try {
    c = await build(pg, "n4notetext");
    const sql = (await c.query("select pg_get_functiondef('public.ruqya_note_rules'::regproc) d")).rows[0].d, re = [...sql.matchAll(/t !?~ '([^']+)'/g)].map((m) => m[1]);
    check(re.length === 2, "two patterns in the database rule");
    const q = async (r) => new Set((await c.query("select i from generate_series(1,1114111) i where i not between 55296 and 57343 and chr(i) ~ $1", [r])).rows.map((x) => x.i));
    const bad = await q(re[0]), seen = await q(re[1]), e1 = [], e2 = [], e3 = [], ctl = (i) => i < 32 || i === 0x85 || i === 0x2028 || i === 0x2029;
    for (let i = 1; i < 0x110000; i++) { if (i >= 0xd800 && i < 0xe000) continue; const s = String.fromCodePoint(i), ok = A.clean(s) === s;
      if (ok && bad.has(i)) e1.push(i.toString(16)); if (!ok && !bad.has(i) && !ctl(i)) e2.push(i.toString(16)); if (ok && !ctl(i) && !!A.name(s) !== seen.has(i)) e3.push(i.toString(16)); }
    check(!e1.length, "the app keeps, the database refuses: " + e1.slice(0, 20)); check(!e2.length, "the app takes out, the database keeps: " + e2.slice(0, 20)); check(!e3.length, "a name for one only: " + e3.slice(0, 20));
    const F = "a9000000-0000-4000-8000-000000000001", add = (t, b) => as(c, "spec", "with f as (insert into public.note_folders (id, name) values ($1, 'Q') returning id) select 1 from f", [F]).then(() => as(c, "spec", "insert into public.note_folders (id, name) values ($1, $2) returning name", [F, t]));
    for (const s of KEEP) { const n = A.name(s), r = await add(n); check(r.ok && r.rows[0].name === n, "saved as a name: " + JSON.stringify(n.slice(0, 30)) + (r.ok ? "" : " " + r.error)); }
    for (const s in DROP) { const n = A.name(s); if (n) { const r = await add(n); check(r.ok, "saved after cleaning: " + JSON.stringify(n) + (r.ok ? "" : " " + r.error)); } }
    for (const s of ["a😀", "☪", "1️⃣", "🇦🇿", "x\uFFFC", "\u200B\u200D", "\u2800"]) { const r = await add(s); check(!r.ok && r.code === "23514", "refused by the database: " + JSON.stringify(s)); }
    // the length: the app counts UTF-16 units, the database signs — the app is never the looser one
    await c.query("insert into public.note_folders (id, owner, name) values ($1, 'a0000000-0000-4000-8000-0000000000c1', 'Q')", [F]);
    const note = (b) => as(c, "spec", "insert into public.notes (folder_id, title, body) values ($1, 'T', $2) returning body", [F, b]);
    for (const s of KEEP) { const r = await note(s); check(r.ok && r.rows[0].body === s, "the body comes back the same: " + JSON.stringify(s.slice(0, 20))); }
    let r = await note("قُ".repeat(10000)); check(r.ok, "20 000 signs are saved"); r = await note("ق".repeat(20001)); check(!r.ok, "20 001 are refused");
  } finally { if (c) await c.end(); if (pg.stop) await pg.stop(); }
};
