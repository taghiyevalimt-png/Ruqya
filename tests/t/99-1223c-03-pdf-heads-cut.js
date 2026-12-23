// PDF in Russian: in «Статистика по услугам» every column head was cut («Зап… Р», «От… М»): the words are longer than in
// Azerbaijani. And with one long employee name the heads of «Общая таблица» too («W…», «С…»). A head must be readable.
const L = require("../lib"), { check } = L;
const hook = () => { window.__tx = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { if (this.canvas.width === 1240) window.__tx.push(String(t)); return f.apply(this, arguments); }; };
module.exports = async () => {
  const db = L.seed(); db.staff.push({ id: L.uuid(), name: "Şəbnəm Ğərib qızı İsmayılova-Həsənzadə Bakı", role: "agent", want: null, created_at: "2026-11-01T00:00:00Z", hide_stats: false });
  const s = await L.open(L.OWNER, { db, lang: "ru", init: [hook, null] });
  try {
    const p = s.page; p.setDefaultTimeout(30000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500); await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
    const cut = await p.evaluate(() => { const o = {}; window.__tx.forEach((t) => { if (/…$/.test(t) && !/^Şəbnəm/.test(t)) o[t] = 1; }); return Object.keys(o); });
    check(!cut.length, "cut column heads: " + cut.join(" | "));
  } finally { await s.close(); }
};
