// PDF, «Qeydiyyat»: the title of a period («Qeydiyyat Raqiherb — Keçən həftə — …») stayed alone at the bottom of a page and
// its table went to the next one (only a fixed 420 px was asked for, the table is taller with ten employees).
const L = require("../lib"), { check } = L;
const hook = () => { window.__tx = []; let pg = 0; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { if (this.canvas.width === 1240) { if (t === "Mərkəz") pg++; if (!this.__deco) window.__tx.push({ t: String(t), pg }); } return f.apply(this, arguments); }; };
module.exports = async () => {
  const bad = [];
  for (const n of [4, 7, 12]) {
    const db = L.seed();
    for (let i = 0; i < n; i++) db.staff.push({ id: L.uuid(), name: "İşçi " + (i + 1), role: "agent", want: null, created_at: "2026-11-01T00:00:00Z", hide_stats: false });
    const s = await L.open(L.OWNER, { db, init: [hook, null] });
    try {
      const p = s.page; p.setDefaultTimeout(30000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500); await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
      (await p.evaluate(() => { const o = []; window.__tx.forEach((z, i, a) => { if (/^Qeydiyyat Raqiherb — /.test(z.t)) { const k = a.slice(i + 1).find((y) => y.t === "Kim"); if (k && k.pg !== z.pg) o.push("«" + z.t + "» on page " + z.pg + ", its table on page " + k.pg); } }); return o; })).forEach((x) => bad.push(n + 3 + " employees: " + x));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
