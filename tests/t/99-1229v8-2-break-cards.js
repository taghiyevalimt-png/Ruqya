// 29.12: Ayarlar → Fasilələr: «İstirahət günü» of Əli on one day and of İlkin on another stood on ONE card with both names, as if both
// were off on both days. The same break of both still shares one card.
const L = require("../lib"), { check, R1, R2 } = L;
module.exports = async () => {
  const db = L.seed(), a = L.bakuToday(2), b = L.bakuToday(4);
  const mk = (rid, d) => ({ id: L.uuid(), title: "İstirahət günü", start_time: "00:00", end_time: "23:59", reader_id: rid, days: null, date_from: d, date_to: d, skip: null, mday: null, created_at: d + "T00:00:00Z" });
  const cards = async (rows) => { db.breaks = rows; const s = await L.open(L.OWNER, { db });
    try { const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(400);
      return await p.evaluate(() => [...document.querySelectorAll(".bgrp")].map((g) => [...g.querySelectorAll(".bnames span")].map((x) => x.textContent).join("+") + ":" + g.querySelectorAll(".bchip").length)); } finally { await s.close(); } };
  const c1 = await cards([mk(R1, a), mk(R2, b)]); check(c1.join() === "Əli:1,İlkin:1", "each on his own card with his own day: " + c1);
  const c2 = await cards([mk(R1, a), mk(R2, a)]); check(c2.join() === "Əli+İlkin:1", "the same day off: one card: " + c2);
};
