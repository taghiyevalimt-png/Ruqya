// 29.12 (check of the new table «Mütəxəssislər üzrə»): the PDF's big tiles Yazdı / Uğurlu / Ləğv are read from the first table with
// these three heads and a «Cəmi» row. The new table stands before «Ümumi cədvəl» and has them too — so the tiles of every day, week and
// month showed ITS total: with the specialists' own bookings and without the hand corrections, not the numbers of the screen's tiles.
const L = require("../lib"), { check } = L;
const hook = () => { window.__tx = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas.width === 1240) window.__tx.push([String(t), this.font]); return f.apply(this, arguments); }; };
module.exports = async () => {
  for (const lang of ["az", "ru"]) {
    const db = L.seed(), a = db.appts[0]; db.appts.length = 0;
    // Wednesday 16.12.2026: this week 12–18.12; the agent wrote 3 (2 over, 1 cancelled), the specialist himself 5 (4 over, 1 cancelled)
    [[L.AGENT, "wait"], [L.AGENT, "wait"], [L.AGENT, "cancel"], [L.SPEC, "wait"], [L.SPEC, "wait"], [L.SPEC, "wait"], [L.SPEC, "wait"], [L.SPEC, "cancel"]].forEach(([by, st], i) =>
      db.appts.push(Object.assign({}, a, { id: L.uuid(), name: "P" + i, phone: "050 234 56 " + (10 + i), date: "2026-12-14", time: String(9 + i).padStart(2, "0") + ":00", reader_id: L.R1, duration: 60, status: st, follow: 0, service: "Ruqya", created_by: by, created_at: "2026-12-14T04:00:00Z", updated_at: "2026-12-14T04:00:00Z" })));
    const s = await L.open(L.OWNER, { db, lang, clock: "2026-12-16T08:00:00Z", init: [hook, null] });
    try {
      const p = s.page; p.setDefaultTimeout(30000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(400);
      const scr = await p.evaluate(() => [...document.querySelectorAll("#main .pertot b")].map((x) => x.textContent.trim()).join("|"));
      check(scr === "3|2|1", lang + ": the screen's tiles: " + scr);
      await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
      const tiles = await p.evaluate(() => { const o = []; let t = ""; window.__tx.forEach((x) => { if (/^(700|bold) (2[89]|3\d|4\d)px/.test(x[1]) && / — /.test(x[0])) t = x[0]; if (/^(700|bold) 54px/.test(x[1])) { const l = o[o.length - 1]; if (l && l[0] === t && l.length < 4) l.push(x[0]); else o.push([t, x[0]]); } }); return o; });
      const wk = tiles.find((x) => x[0].indexOf(lang === "ru" ? "Эта неделя — " : "Bu həftə — ") === 0), mo = tiles.find((x) => x[0].indexOf(lang === "ru" ? "Этот месяц — " : "Bu ay — ") === 0);
      check(wk && wk.slice(1).join("|") === scr, lang + ": the PDF's tiles of this week " + JSON.stringify(wk || [tiles, await p.evaluate(() => window.__tx.slice(0, 12))]) + " are the screen's " + scr);
      check(mo && mo.slice(1).join("|") === scr, lang + ": the PDF's tiles of this month " + JSON.stringify(mo || tiles) + " are the screen's " + scr);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
