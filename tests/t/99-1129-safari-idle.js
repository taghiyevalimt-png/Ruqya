// 29.11 (bug hunt): Safari — every iPhone — has no requestIdleCallback, so the days and tabs drawn ahead (the smoothness
// work of 29.11) never happened on iPhones. Here the page runs without it, as in Safari: the next day must already be
// drawn and measured at the moment of the tap, and a tab never opened before must show its content at once.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed(), viewport: { width: 390, height: 760 }, init: [() => { try { delete window.requestIdleCallback; window.requestIdleCallback = undefined; } catch (e) {} }, null] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    check(await p.evaluate(() => typeof window.requestIdleCallback !== "function"), "the page runs without requestIdleCallback (as Safari)");
    await p.waitForTimeout(6000);
    // a day ahead: at the tap it is already measured (a fresh one is measured only after the tap's task)
    for (const n of [1, 1, -1]) {
      const r = await p.evaluate((n) => { const before = document.getElementById("cal"); document.querySelector('[data-act="shift"][data-n="' + n + '"]').click(); const c = document.getElementById("cal"); return { other: c !== before, d: c.dataset.d, fitted: /--fitnfs/.test(c.getAttribute("style") || "") }; }, n);
      check(r.other && r.fitted, "day " + n + " was drawn ahead (measured at the tap): " + JSON.stringify(r));
      await p.waitForTimeout(1500);
    }
    // tabs never opened: drawn ahead while idle
    for (const t of ["stats", "cash", "readers"]) {
      const r = await p.evaluate((t) => { document.querySelector('#tabs [data-tab="' + t + '"]').click(); const m = document.getElementById("main"); return m.children.length; }, t);
      check(r > 0, "the tab «" + t + "» shows its content at the tap: " + r);
      await p.waitForTimeout(800);
    }
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
