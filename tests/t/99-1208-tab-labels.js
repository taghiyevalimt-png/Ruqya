// 08.12 (owner, queue item 22): every bottom button has its name under its picture (before: only the open one), and the
// right pictures: a gear for «Ayarlar», people for «Pasiyentlər» (before: people on Ayarlar, a document on Pasiyentlər).
// On every phone width and in both languages each name is whole (never cut, never «…») and readable (≥ 8 px), the
// row's names one size where they fit (a longer one — two on a 320 px phone — a little smaller), all buttons the same width.
const { open, check, OWNER, AGENT, seed } = require("../lib");
module.exports = async () => {
  for (const [w, lang, who] of [[320, "", OWNER], [320, "ru", OWNER], [360, "ru", AGENT], [390, "", OWNER], [430, "ru", OWNER]]) {
    const s = await open(who, { db: seed(), lang, viewport: { width: w, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2200);
      const r = await p.evaluate(() => [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => ({ t: b.dataset.tab, name: b.textContent.trim(), fs: parseFloat(getComputedStyle(b).fontSize), cut: b.scrollWidth > b.clientWidth + 1, w: Math.round(b.getBoundingClientRect().width), gear: !!b.querySelector('svg circle[r="3"]') && /a2 2 0 1 1/.test(b.innerHTML), people: (b.querySelectorAll("svg circle").length === 1 && !!b.querySelector('svg circle[r="3.5"]')) })));
      const tag = w + (lang || "az") + ": ";
      check(r.every((x) => x.name && x.fs >= 8 && !x.cut), tag + "every name shown whole: " + JSON.stringify(r.map((x) => [x.t, x.fs, x.cut])));
      check(Math.max(...r.map((x) => x.w)) - Math.min(...r.map((x) => x.w)) <= 2, tag + "the same width: " + r.map((x) => x.w));
      const fs = r.map((x) => x.fs).sort((a, b) => a - b);
      check(fs.filter((x) => x === fs[fs.length - 1]).length >= r.length - (r.length >= 6 ? 3 : w <= 320 ? 2 : 1), tag + "one size (one longer name — two on a 320 px phone, three with six buttons (08.12: «Bugün» for agents) — may be smaller): " + fs);
      const g = r.find((x) => x.t === "readers"), pt = r.find((x) => x.t === "patients");
      check(g && g.gear && !g.people, tag + "Ayarlar has the gear");
      check(pt && pt.people, tag + "Pasiyentlər has the people");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
