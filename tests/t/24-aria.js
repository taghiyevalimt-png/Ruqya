// V-01/V-02: axe-core WCAG 2.1 A/AA rules — 0 violations on every main screen and the main windows, for the three roles,
// both languages and both looks (Gecə / Qum). 19.12 (c4): the old run clicked «Qaydalar», a statistics section that no
// longer exists, so the test could only fail; now it walks the current screens.
// axe-core: `cd tests && npm ci` (devDependency), or put a folder that holds node_modules/axe-core on NODE_PATH, or set
// RUQYA_AXE=/path/to/axe.min.js. Without it the test stops with «SKIP (environment)» — the known skip of CLAUDE.md.
// Documented exceptions (owner's design, reported 19.12, not «fixed» here):
//  - text in the brand brown #9A765E on the sand cards («Qum»: table heads, «Dəyiş», tags, links) — 2.4–3.1:1;
//  - the half-hour ticks of the calendar axis (.hh, 9 px, dimmed on purpose; the full hours are readable);
//  - a day of the month window that shows a count («19» and a small «1»): its name is «Şənbə, 19 dekabr, 1 qəbul»;
//    axe glues the two numbers («191») for label-content-name-mismatch; the count stays real text (tests read it).
const fs = require("fs");
const L = require("../lib");
const { check } = L;
function axePath() {
  try { return require.resolve("axe-core/axe.min.js"); } catch (e) { /* not installed here */ }
  if (process.env.RUQYA_AXE && fs.existsSync(process.env.RUQYA_AXE)) return process.env.RUQYA_AXE;
  return "";
}
const BRAND = /^#9a765e$/i;
module.exports = async () => {
  const ax = axePath();
  if (!ax) throw new Error("SKIP (environment): axe-core is not installed — cd tests && npm ci, or NODE_PATH=<dir>/node_modules, or RUQYA_AXE=<axe.min.js>");
  const AXE = fs.readFileSync(ax, "utf8");
  const bad = [];
  const runs = [
    { who: L.OWNER, lang: "", look: "night", sheets: true },
    { who: L.AGENT, lang: "ru", look: "sand", sheets: true },
    { who: L.SPEC, lang: "", look: "sand", sheets: false },
    { who: L.OWNER, lang: "ru", look: "sand", sheets: false },
  ];
  for (const r of runs) {
    const tag = (r.who === L.OWNER ? "owner" : r.who === L.AGENT ? "agent" : "spec") + "/" + (r.lang || "az") + "/" + r.look;
    const s = await L.open(r.who, { db: L.seed(), lang: r.lang, bypassCSP: true, viewport: { width: 390, height: 844 },
      init: [(lk) => { try { if (!sessionStorage.getItem("c4lk")) { localStorage.setItem("ruqya.look3", lk); sessionStorage.setItem("c4lk", "1"); } } catch (e) { /* storage off */ } }, r.look] });
    try {
      const p = s.page; p.setDefaultTimeout(6000);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3300);
      const run = async (label) => {
        await p.addScriptTag({ content: AXE }).catch(() => {});
        const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations
          .map((x) => ({ id: x.id, nodes: x.nodes.map((n) => ({ t: n.target.join(" "), fg: (n.any[0] && n.any[0].data && n.any[0].data.fgColor) || "", hh: /class="hh"/.test(n.html || ""), mp: /data-act="m-pick"/.test(n.html || "") })) })));
        for (const x of v) {
          const nodes = x.id === "color-contrast" ? x.nodes.filter((n) => !BRAND.test(n.fg) && !n.hh) : x.id === "label-content-name-mismatch" ? x.nodes.filter((n) => !n.mp) : x.nodes;
          if (nodes.length) bad.push(tag + " " + label + " → " + x.id + ": " + nodes.slice(0, 3).map((n) => n.t + (n.fg ? " " + n.fg : "")).join(" ; "));
        }
      };
      const close = async () => { await p.keyboard.press("Escape").catch(() => {}); await p.click('#sheet [data-act="close"]', { timeout: 600 }).catch(() => {}); await p.click('[data-act="draft-drop"]', { timeout: 400 }).catch(() => {}); await p.waitForTimeout(350); };
      const tabs = await p.$$eval("#tabs [data-tab]:not([hidden])", (x) => x.map((n) => n.getAttribute("data-tab")));
      for (const t of tabs) {
        await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(500); await run(t);
        if (t === "stats") for (const sec of await p.$$eval('#top [data-act="st-sec"]', (x) => x.map((n) => n.getAttribute("data-id")))) { await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(450); await run("stats/" + sec); }
        if (t === "readers") for (const sec of await p.$$eval('#top [data-act="set-sec"], #main [data-act="set-sec"]', (x) => x.map((n) => n.getAttribute("data-id")))) { await p.click('[data-act="set-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(450); await run("readers/" + sec); }
      }
      if (r.who === L.SPEC) {   // 01.01.2027: «Qeydlər» — the folder's name, writing, a folder, reading
        await p.click('#tabs [data-tab="notes"]'); await p.click('[data-act="nt-fold"]'); await p.waitForTimeout(700); await run("notes/folder's name");
        await p.fill("#nt-name", "Gözdəymə"); await p.click('[data-act="nt-fsave"]'); await p.click('[data-act="nt-new"]'); await p.waitForTimeout(700); await run("notes/writing");
        await p.fill("#nt-title", "Fələq"); await p.fill("#nt-body", "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ\nDe: Sığınıram"); await p.click('[data-act="nt-save"]'); await p.locator('[data-act="nt-view"]').waitFor(); await p.waitForTimeout(600); await run("notes/folder");
        await p.click('[data-act="nt-view"]'); await p.waitForTimeout(700); await run("notes/reading"); await close();
      }
      if (r.sheets) {
        await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500);
        for (const [sel, label] of [[".fab", "new booking"], ["#cal .ev", "booking"], ['[data-act="month"]', "month"]]) {
          if (!(await p.$(sel))) { bad.push(tag + " no " + sel); continue; }
          await p.click(sel); await p.waitForTimeout(700); await run(label); await close();
        }
      }
    } finally { await s.close(); }
  }
  check(!bad.length, "axe violations: " + bad.join(" | "));
};
