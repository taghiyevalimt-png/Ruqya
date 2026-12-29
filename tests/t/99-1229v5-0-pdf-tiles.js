// The PDF's tiles (Yazdı / Uğurlu / Ləğv) must be the screen's tiles: the sales totals of «Ümumi cədvəl». Since the table
// «Mütəxəssislər üzrə» stands above it (29.12), the tiles were taken from THAT table — with the bookings the specialists
// wrote themselves and without the hand corrections: the screen said 2, the PDF 5.
const L = require("../lib"), { check } = L;
const hook = () => { window.__tl = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { if (this.canvas.width === 1240 && /54px/.test(this.font)) window.__tl.push(String(t)); return f.apply(this, arguments); }; };
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], mk = (by, i, st) => Object.assign({}, a, { id: L.uuid(), reader_id: L.R1, name: "Pasiyent " + i, phone: "050 234 56 " + (10 + i), date: "2026-12-28", time: 9 + i + ":00", duration: 60, status: st || "wait", created_by: by, created_at: "2026-12-27T08:00:00Z", updated_at: "2026-12-27T08:00:00Z" });
  db.appts = [mk(L.AGENT, 0), mk(L.AGENT, 1), mk(L.SPEC, 2), mk(L.SPEC, 3), mk(L.SPEC, 4, "cancel")];
  const s = await L.open(L.OWNER, { db, clock: "2026-12-29T10:00:00Z", init: [hook, null] });
  try {
    const p = s.page; p.setDefaultTimeout(60000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await L.goSec(p, "cweek"); await p.waitForTimeout(500);
    const scr = await p.locator("#main .pertot b").allTextContents();
    await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
    const tl = await p.evaluate(() => window.__tl), days = 8, w = tl.slice(days * 3, days * 3 + 3);   // «Bugün» has 8 days, then «Bu həftə»
    check(tl.length === (days + 4) * 3, "tiles drawn: " + tl.length);
    check(w.join() === scr.join(), "«Bu həftə»: screen " + scr.join(" / ") + ", PDF " + w.join(" / "));
  } finally { await s.close(); }
};
