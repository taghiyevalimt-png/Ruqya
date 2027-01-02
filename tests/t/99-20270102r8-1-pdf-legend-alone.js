// PDF on a database as big as the real one: the line «R — Ruqya, H — Hicama, …» under «Xidmətlər üzrə statistika» went to the next page —
// after a week and a month it stood there alone: five empty pages in one file, a table without the meaning of its letters.
const L = require("../lib"), { check } = L, { live, CLOCK } = require("../live-data");
const hook = () => { window.__tx = []; let pg = 0; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas.width === 1240) { if (t === "Mərkəz") pg++; if (!this.__deco) window.__tx.push({ t: String(t), pg, y }); } return f.apply(this, arguments); }; };
module.exports = async () => {
  for (const [lang, title] of [["", "Xidmətlər üzrə statistika"]]) {   // in Russian the letters alone are the heads: that table is large and has its page
    const s = await L.open(L.OWNER, { db: live(), clock: CLOCK, lang, init: [hook, null] });
    try {
      const p = s.page; p.setDefaultTimeout(60000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(800);
      await p.click('#tabs [data-tab="stats"]'); await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
      const tx = await p.evaluate(() => window.__tx), bad = []; let n = 0;
      tx.forEach((z, i) => { if (z.t !== title) return; n++; const k = tx.slice(i + 1).find((q) => /^[RР] — /.test(q.t)); if (!k || k.pg !== z.pg) bad.push("page " + z.pg + " → " + (k && k.pg)); else if (k.y > 1754 - 75) bad.push("on the footer: " + k.y); });
      check(n >= 12, "the tables are there: " + n); check(!bad.length, (lang || "az") + ": the letters' line is not under its table: " + bad.join(", "));
    } finally { await s.close(); }
  }
};
