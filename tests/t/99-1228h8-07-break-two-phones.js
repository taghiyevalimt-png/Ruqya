// A break's window was open here while another phone moved the break and made it end earlier; renaming it here put the old time and the
// old last day back. Only what was changed here is changed.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), id = L.uuid(); db.breaks = [{ id, title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: L.R1, days: null, date_from: L.bakuToday(-5), date_to: null, skip: null, mday: null, created_at: "2026-11-01T00:00:00Z" }];
  const s = await L.open(L.OWNER, { db, rt: true }), b = () => db.breaks.find((x) => x.id === id);
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    const open = async () => { await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.locator('[data-act="brk-open"]').first().click(); await p.click('[data-act="brk-edit-all"]'); await p.locator("#b-title").waitFor(); };
    await open(); Object.assign(b(), { start_time: "14:00", end_time: "14:45", date_to: L.bakuToday(9) }); s.ctl.rt("UPDATE", "breaks", b(), { id }); await p.waitForTimeout(900);
    await p.fill("#b-title", "Günorta namazı"); await p.click('[data-act="save-break"]'); await p.waitForTimeout(1200);
    check(b().title === "Günorta namazı", "the name typed here"); check(String(b().start_time).slice(0, 5) === "14:00" && String(b().end_time).slice(0, 5) === "14:45", "the other phone's time is undone: " + b().start_time + "–" + b().end_time);
    check(b().date_to === L.bakuToday(9), "the other phone's last day is undone: " + b().date_to);
    await open(); await p.fill("#b-start", "15:00"); await p.fill("#b-end", "15:30"); await p.fill("#b-until", ""); await p.click('[data-act="save-break"]'); await p.waitForTimeout(1200);
    check(String(b().start_time).slice(0, 5) === "15:00" && !b().date_to && db.breaks.length === 1, "own changes: " + JSON.stringify(db.breaks));
  } finally { await s.close(); }
};
