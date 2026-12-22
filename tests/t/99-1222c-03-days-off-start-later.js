// 22.12: days off (or a repeating break) ahead, opened in Ayarlar → Fasilələr → «Dəyiş» and given a later first day: the new
// date was dropped without a word, the days in between stayed closed.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = L.bakuToday(5), b = L.bakuToday(7), c = L.bakuToday(10);
  db.breaks = [{ id: L.uuid(), title: "Məzuniyyət", start_time: "00:00", end_time: "23:59", reader_id: L.R1, days: null, date_from: a, date_to: c, skip: null, mday: null, created_at: "2026-12-05T00:00:00Z" }];
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]');
    await p.locator('[data-act="brk-open"]').first().click(); await p.click('#sheet [data-act="brk-edit-all"]');
    check(await p.inputValue("#b-date") === a, "the form shows the first day");
    await p.fill("#b-date", b); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(900);
    check(db.breaks.length === 1 && db.breaks[0].date_from === b && db.breaks[0].date_to === c, "the first day chosen (" + b + ") is saved: " + JSON.stringify(db.breaks.map((x) => [x.date_from, x.date_to])));
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
