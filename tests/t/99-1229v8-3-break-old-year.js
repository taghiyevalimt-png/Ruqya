// 29.12.2026: on a computer the year stays 2026 when only day and month are typed. A new break in last January is asked about (23.12), but
// a break MOVED there was not (it left December and closed nothing in January), nor days off «02.01.2026 – 05.01.2027» (the whole centre closed at once).
const L = require("../lib"), { check, R1 } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  db.breaks = [{ id: L.uuid(), title: "Görüş", start_time: "13:00", end_time: "14:00", reader_id: R1, days: null, date_from: "2026-12-30", date_to: "2026-12-30", skip: null, mday: null, created_at: "2026-12-01T00:00:00Z" }];
  const s = await L.open(L.OWNER, { db, clock: "2026-12-29T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]');
    await p.locator('[data-act="brk-open"]').first().click(); await p.click('#sheet [data-act="brk-edit-all"]');
    await p.fill("#b-date", "2026-01-02"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700);
    check(db.breaks[0].date_from === "2026-12-30" && /2026/.test(await p.textContent("#b-err")), "moved to last January: asked first: " + db.breaks[0].date_from);
    await p.fill("#b-date", "2027-01-02"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(900);
    check(db.breaks[0].date_from === "2027-01-02" && db.breaks[0].date_to === "2027-01-02", "the right year is saved at once: " + db.breaks[0].date_from);
    // days off
    await p.click('[data-act="new-off"]'); await p.fill("#b-date", "2026-01-02"); await p.fill("#b-until", "2027-01-05"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700);
    check(db.breaks.length === 1 && /2026/.test(await p.textContent("#b-err")), "days off from last January: asked first: " + db.breaks.length);
    await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(900);
    check(db.breaks.length === 2, "a second tap saves it (a long leave that began earlier)");
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
