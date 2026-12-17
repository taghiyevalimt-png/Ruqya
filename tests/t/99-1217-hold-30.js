// 17.12 (owner chose «2»): a reserve may stand up to 30 days, so that time is kept with «⏳ Rezerv» and not with a
// one-letter placeholder booking (33 of those in 3 days; 11 in a month were counted as «Uğurlu» sessions). The form
// offers 1 / 3 / 7 / 14 / 30 days (3 by default); a 30-day reserve for a session two months ahead ends in 30 days;
// for a session in 10 days it ends a day before the session.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed(), viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const book = async (name, n, days) => {
      const d = L.bakuToday(n);
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      await p.fill("#f-line", name + " 050 444 5" + (100 + n) + " 12:00 Əli"); await p.waitForTimeout(250);
      await p.fill("#f-date", d); await p.dispatchEvent("#f-date", "change"); await p.waitForTimeout(150);
      await p.check("#f-hold"); await p.waitForTimeout(100);
      const opts = await p.evaluate(() => [...document.querySelectorAll("#f-holdd option")].map((o) => o.value + (o.selected ? "*" : "")));
      await p.selectOption("#f-holdd", String(days)).catch(() => {});
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1200);
      const a = s.db.appts.find((x) => x.name === name);
      return [opts.join(","), a, d];
    };
    const now = Date.now();
    const [o1, a1] = await book("Otuz Gün", 60, 30);
    check(o1 === "1,3*,7,14,30", "the form offers 1/3/7/14/30 days, 3 by default: " + o1);
    const h1 = a1 && a1.hold_until ? (+new Date(a1.hold_until) - now) / 864e5 : 0;
    check(a1 && a1.status === "hold" && Math.abs(h1 - 30) < 0.05, "a 30-day reserve is saved for 30 days: " + h1.toFixed(2));
    const [, a2, d2] = await book("Yaxın Otuz", 10, 30);
    const lim = +new Date(d2 + "T08:00:00Z") - 864e5;   // 12:00 Baku, a day before
    check(a2 && a2.status === "hold" && Math.abs(+new Date(a2.hold_until) - lim) < 120000, "a session in 10 days: the reserve ends a day before it: " + (a2 && a2.hold_until));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
