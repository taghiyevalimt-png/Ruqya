// 22.12: a repeating break with no first day (written before 22.11): «Bütün günlər» from a day of next week cut off all days
// before that day — today and tomorrow had no break any more and could be booked.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), occ = L.bakuToday(5);
  db.breaks = [{ id: L.uuid(), title: "Nahar", start_time: "13:00", end_time: "14:00", reader_id: null, days: null, date_from: null, date_to: null, skip: null, mday: null, created_at: "2026-11-05T00:00:00Z" }];
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await L.goDay(p, occ); await p.locator('#cal [data-act="brk-one"]').first().click(); await p.click('#sheet [data-act="brk-edit"]');
    await p.fill("#b-end", "14:30"); await p.click('#sheet [data-act="save-break"]'); await p.click('#sheet [data-act="brk-scope"][data-id="all"]'); await p.waitForTimeout(900);
    const b = db.breaks[0];
    check(db.breaks.length === 1 && b.end_time.slice(0, 5) === "14:30", "saved: " + JSON.stringify(db.breaks));
    check(!b.date_from || b.date_from <= L.bakuToday(), "«Bütün günlər» keeps the break on the days before the tapped one (" + occ + "): date_from " + b.date_from);
    await L.goDay(p, L.bakuToday(1)); check(await p.locator('#cal [data-act="brk-one"]').count() > 0, "tomorrow still shows the break");
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
