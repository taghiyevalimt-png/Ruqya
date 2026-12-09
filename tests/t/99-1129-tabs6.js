// Owner 28.11: «кнопки сделай побольше в длину, чтобы удобнее было нажимать»; 29.11: «Mesajlar» removed — six bottom
// buttons, each at least 56 px tall and wide enough for a thumb, the open one with its name; (08.12) the round + stands
// bottom-right above the bar on every phone width, covering none of them.
const { open, check, OWNER, SPEC, seed } = require("../lib");
module.exports = async () => {
  for (const [w, lang] of [[320, ""], [360, "ru"], [390, ""], [430, "ru"], [1024, ""]]) {
    const s = await open(OWNER, { db: seed(), lang, viewport: { width: w, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const r = await p.evaluate(() => { const bs = [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => { const q = b.getBoundingClientRect(); return { t: b.dataset.tab, l: q.left, r: q.right, w: q.width, h: q.height, top: q.top }; });
        const f = document.getElementById("fab").getBoundingClientRect(); return { bs, fab: { l: f.left, r: f.right, b: f.bottom, c: (f.left + f.right) / 2 } }; });
      const tag = w + (lang || "az") + ": ";
      check(r.bs.length === 5 && r.bs.map((b) => b.t).join() === "day,stats,patients,readers,reg", tag + "five buttons (Kassa removed 07.12): " + r.bs.map((b) => b.t));
      check(r.bs.every((b) => b.h >= 56 && b.w >= 34), tag + "each ≥ 56 px tall, ≥ 34 px wide: " + JSON.stringify(r.bs.map((b) => [b.t, Math.round(b.w), Math.round(b.h)])));
      // 08.12 (owner, approved new look): the + stands bottom-right over the screen, above the bar, covering no button
      check(r.fab.b <= Math.min(...r.bs.map((b) => b.top)) + 1 && r.fab.r > w * 0.7, tag + "the + is bottom-right above the bar: " + JSON.stringify([r.fab, r.bs[0].top]));
      // 09.12 (Editorial 2.0): the open tab is wider (its name), the others share the rest equally
      const ws = r.bs.slice(1).map((b) => b.w);
      check(Math.max(...ws) - Math.min(...ws) <= 2 && r.bs[0].w > ws[0], tag + "the open one wider, the others the same width: " + r.bs.map((b) => Math.round(b.w)));
      const act = await p.evaluate(() => { const b = document.querySelector('#tabs [aria-current="page"]'); return b.scrollWidth <= b.clientWidth + 1; });
      check(act, tag + "the open button's name is not cut");
      for (const t of ["stats", "reg", "readers", "patients"]) { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(500);
        const ok = await p.evaluate(() => { const b = document.querySelector('#tabs [aria-current="page"]'); return b.scrollWidth <= b.clientWidth + 1; });
        check(ok, tag + t + ": the open button's name is not cut"); }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // a specialist: the + bottom-right, above the bar
  const s = await open(SPEC, { db: seed(), viewport: { width: 390, height: 760 } });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const bs = [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => { const q = b.getBoundingClientRect(); return { t: b.dataset.tab, l: q.left, r: q.right }; });
      const f = document.getElementById("fab"); const q = f.getBoundingClientRect(); return { bs, hidden: f.hidden, fl: q.left, fr: q.right, fb: q.bottom, top: document.getElementById("tabs").getBoundingClientRect().top }; });
    if (!r.hidden) check(r.fb <= r.top + 1 && r.fr > 300, "specialist (" + r.bs.length + " buttons): the + bottom-right above the bar: " + JSON.stringify(r));
    else check(true, "the specialist has no + here");
  } finally { await s.close(); }
};
