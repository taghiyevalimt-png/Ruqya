// 08.12 (owner, queue item 22): every bottom button has its name under its picture (before: only the open one), and the
// right pictures: a gear for «Ayarlar», people for «Pasiyentlər» (before: people on Ayarlar, a document on Pasiyentlər).
// On every phone width and in both languages each name is whole (never cut, never «…») and readable (≥ 8 px), the
// row's names one size where they fit (a longer one — two on a 320 px phone — a little smaller), all buttons the same width.
// 09.12 (owner approved «Editorial 2.0»): the bar is a floating pill — the open tab shows its name whole, the others only
// the picture; their names stay in the button for screen readers. The other buttons share the width equally.
const { open, check, OWNER, AGENT, seed } = require("../lib");
module.exports = async () => {
  for (const [w, lang, who] of [[320, "", OWNER], [320, "ru", OWNER], [360, "ru", AGENT], [390, "", OWNER], [430, "ru", OWNER]]) {
    const s = await open(who, { db: seed(), lang, viewport: { width: w, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2200);
      const r = await p.evaluate(() => [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => ({ t: b.dataset.tab, name: b.textContent.trim(), fs: parseFloat(getComputedStyle(b).fontSize), cut: b.scrollWidth > b.clientWidth + 1, w: Math.round(b.getBoundingClientRect().width), on: b.getAttribute("aria-current") === "page" ? 1 : 0, gear: !!b.querySelector('svg circle[r="3"]') && /a2 2 0 1 1/.test(b.innerHTML), people: (b.querySelectorAll("svg circle").length === 1 && !!b.querySelector('svg circle[r="3.5"]')) })));
      const tag = w + (lang || "az") + ": ";
      const on = r.find((x) => /^1$/.test(String(x.on))), off = r.filter((x) => x !== on);
      check(on && on.fs >= 12 && !on.cut, tag + "the open tab's name shown whole: " + JSON.stringify(on));
      check(r.every((x) => x.name), tag + "every button keeps its name (screen readers): " + r.map((x) => x.name));
      check(off.every((x) => x.fs === 0) && Math.max(...off.map((x) => x.w)) - Math.min(...off.map((x) => x.w)) <= 2 && off.every((x) => x.w < on.w), tag + "the others a picture, the same width: " + JSON.stringify(r.map((x) => [x.t, x.fs, x.w])));
      const g = r.find((x) => x.t === "readers"), pt = r.find((x) => x.t === "patients");
      check(g && g.gear && !g.people, tag + "Ayarlar has the gear");
      check(pt && pt.people, tag + "Pasiyentlər has the people");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
