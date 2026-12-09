// Owner 28.11: «кнопки сделай побольше в длину, чтобы удобнее было нажимать»; 29.11: «Mesajlar» removed — six bottom
// buttons, each at least 56 px tall and wide enough for a thumb, the open one with its name; the round + stays in the
// gap in the middle (since 07.12, without Kassa: 2 buttons left, 3 right) on every phone width, covering none of them.
const { open, check, OWNER, SPEC, seed } = require("../lib");
module.exports = async () => {
  for (const [w, lang] of [[320, ""], [360, "ru"], [390, ""], [430, "ru"], [1024, ""]]) {
    const s = await open(OWNER, { db: seed(), lang, viewport: { width: w, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const r = await p.evaluate(() => { const bs = [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => { const q = b.getBoundingClientRect(); return { t: b.dataset.tab, l: q.left, r: q.right, w: q.width, h: q.height }; });
        const f = document.getElementById("fab").getBoundingClientRect(); return { bs, fab: { l: f.left, r: f.right, c: (f.left + f.right) / 2 } }; });
      const tag = w + (lang || "az") + ": ";
      check(r.bs.length === 5 && r.bs.map((b) => b.t).join() === "day,stats,patients,readers,reg", tag + "five buttons (Kassa removed 07.12): " + r.bs.map((b) => b.t));
      check(r.bs.every((b) => b.h >= 56 && b.w >= 34), tag + "each ≥ 56 px tall, ≥ 34 px wide: " + JSON.stringify(r.bs.map((b) => [b.t, Math.round(b.w), Math.round(b.h)])));
      const left = r.bs[1], right = r.bs[2];
      check(r.fab.l >= left.r - 1 && r.fab.r <= right.l + 1, tag + "the + is in the gap between the 2nd and the 3rd: " + JSON.stringify([left.r, r.fab.l, r.fab.r, right.l]));
      const act = await p.evaluate(() => { const b = document.querySelector('#tabs [aria-current="page"]'); return b.scrollWidth <= b.clientWidth + 1; });
      check(act, tag + "the open button's name is not cut");
      for (const t of ["stats", "reg", "readers", "patients"]) { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(500);
        const ok = await p.evaluate(() => { const b = document.querySelector('#tabs [aria-current="page"]'); return b.scrollWidth <= b.clientWidth + 1; });
        check(ok, tag + t + ": the open button's name is not cut"); }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // a specialist without products: six buttons, the + still in the middle gap
  const s = await open(SPEC, { db: seed(), viewport: { width: 390, height: 760 } });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const bs = [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => { const q = b.getBoundingClientRect(); return { t: b.dataset.tab, l: q.left, r: q.right }; });
      const f = document.getElementById("fab"); const q = f.getBoundingClientRect(); return { bs, hidden: f.hidden, fl: q.left, fr: q.right }; });
    if (!r.hidden) { const i = Math.floor(r.bs.length / 2); check(r.fl >= r.bs[i - 1].r - 1 && r.fr <= r.bs[i].l + 1, "specialist (" + r.bs.length + " buttons): the + in the middle gap: " + JSON.stringify(r)); }
    else check(true, "the specialist has no + here");
  } finally { await s.close(); }
};
