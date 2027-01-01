// 07.12 (owner): «раздел кассу надо полностью удалить и всё что с ним связано (раздел продуктов и статистику продуктов)».
// No «Kassa» tab (the round «+» moves next to «Pasiyentlər»), no product sales, catalogue, expenses or their shares are
// read or listened to, «Statistika» has no «Məhsul», a sale written on another phone changes nothing on the screen.
// The data stay in the database (history, the journal of changes).
const { open, check, OWNER, AGENT, SPEC, seed } = require("../lib");
const KASSA = /\/rest\/v1\/(expenses|product_sales|products|product_shares)\b/;
module.exports = async () => {
  for (const who of [OWNER, AGENT, SPEC]) {
    const s = await open(who, { db: seed() });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      check(await p.locator('#tabs [data-tab="cash"]').count() === 0, "no «Kassa» tab");
      check(!/Kassa/.test(await p.locator("#tabs").textContent()), "the word Kassa is not in the menu");
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(700);
      check(await p.locator('[data-act="st-sec"][data-id="prod"]').count() === 0 && !/Məhsul/.test(await p.locator("#main").textContent()), "no «Məhsul» in Statistika");
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500);
      // the old «+» is placed by the tab after it: next to «Pasiyentlər» now (01.01.2027: a specialist with «Qeydlər» and «Qeydiyyat» has six tabs — before «Ayarlar», in the middle)
      const fab = await p.evaluate(() => { const v = [...document.querySelectorAll("#tabs button")].filter((x) => !x.hidden), b = v[Math.floor(v.length / 2)]; return b ? parseFloat(getComputedStyle(b).marginLeft) : -1 });
      check(fab >= 60 || !(await p.evaluate(() => document.body.classList.contains("withfab"))), "the round «+» has its room in the middle of the tabs: " + fab);
      // a sale made on another phone (an old app) — nothing is shown, nothing is reloaded
      const before = s.ctl.log.length;
      await p.evaluate(() => window.__rtEmit && window.__rtEmit({ table: "product_sales", eventType: "INSERT", new: { id: "x1", date: "2026-12-07", amount: 5 } }));
      await p.waitForTimeout(800);
      check(!s.ctl.log.slice(before).some((x) => KASSA.test(x)), "a product sale from elsewhere is ignored");
      const asked = s.ctl.log.filter((x) => KASSA.test(x));
      check(!asked.length, "nothing of the Kassa is read: " + asked.join(" | "));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
