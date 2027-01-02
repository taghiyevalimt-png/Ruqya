// 02.01.2027: «Kopyala» in a booking's window and in «Günün siyahısı» pressed twice within 2.5 s: the button said «Kopyalandı ✓» for ever.
const { open, check, seed, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20"; Object.assign(db.appts[0], { date: day, time: "20:00" });
  const s = await open(AGENT, { db, clock: day + "T05:10:00Z", viewport: { width: 390, height: 760 } });
  try {
    const p = s.page, bad = []; p.setDefaultTimeout(20000); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(800);
    await p.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.resolve() } }); });
    for (const [w, op, q] of [["the booking", "#cal .ev", "appt-copy"], ["the day's list", '[data-act="daylist"]', "dl-copy"]]) {
      await p.evaluate((o) => document.querySelector(o).click(), op); const b = p.locator('#sheet [data-act="' + q + '"]').first(); await b.waitFor(); await p.waitForTimeout(900);
      const t0 = await b.textContent(); await b.click(); await p.waitForTimeout(300); check(/Kopyalandı/.test(await b.textContent()), w + ": the answer of the tap"); await b.click(); await p.waitForTimeout(600); await p.clock.runFor(4000); await p.waitForTimeout(200);
      const t1 = await b.textContent(); if (t1 !== t0) bad.push(w + ": «" + t0 + "» → «" + t1 + "»"); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(900); }
    check(!bad.length, bad.join("; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
