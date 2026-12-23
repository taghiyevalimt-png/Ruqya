// PDF of Statistika in Russian: «Регистрации Raqiherb — Этот месяц — Декабрь 2026 (4 декабря – 31 декабря 2026)» does not fit
// at the smallest title size and ran off the right edge of the page (the end of the period was lost). No text of the file may
// leave the page's margins.
const L = require("../lib"), { check } = L;
const hook = () => { window.__tx = []; let pg = 0; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas.width === 1240) { if (t === "Mərkəz") pg++; const w = this.measureText(t).width, l = this.textAlign === "right" ? x - w : this.textAlign === "center" ? x - w / 2 : x; window.__tx.push({ t: String(t), r: l + w, pg, y }); } return f.apply(this, arguments); }; };
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), lang: "ru", init: [hook, null] });
  try {
    const p = s.page; p.setDefaultTimeout(30000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500); await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
    const out = await p.evaluate(() => window.__tx.filter((z) => z.r > 1240 - 90 + 2).map((z) => "page " + z.pg + ": «" + z.t + "» ends at " + Math.round(z.r) + " of 1240"));
    check(!out.length, "text past the page's margin — " + out.join("; "));
    const all = await p.evaluate(() => window.__tx.map((z) => z.t).join(" "));
    check((all.match(/Регистрации Raqiherb — Этот месяц/g) || []).length === 1, "the title is there once");
  } finally { await s.close(); }
};
