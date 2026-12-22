// 22.12: Ayarlar → Fasilələr → «Dəyiş» of a weekly break opened the form on today's date: saving only another hour moved
// «hər cümə» to today's week day (every Friday lost its break, every Tuesday got one).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(), wd = (d) => (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7 + 1, day = wd(L.bakuToday(3));
  db.breaks = [{ id: L.uuid(), title: "Cümə namazı", start_time: "13:00", end_time: "14:00", reader_id: null, days: [day], date_from: L.bakuToday(3 - 28), date_to: null, skip: null, mday: null, created_at: t + "T00:00:00Z" }];
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]');
    await p.locator('[data-act="brk-open"]').first().click(); await p.click('#sheet [data-act="brk-edit-all"]');
    await p.fill("#b-end", "14:30"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(900);
    const b = db.breaks[0];
    check(db.breaks.length === 1 && b.end_time.slice(0, 5) === "14:30", "the new end is saved: " + JSON.stringify(db.breaks));
    check(JSON.stringify(b.days) === JSON.stringify([day]), "only the end was changed, the week day stays " + day + ": " + JSON.stringify(b.days));
    check(b.date_from === L.bakuToday(3 - 28), "the first day stays: " + b.date_from);
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
