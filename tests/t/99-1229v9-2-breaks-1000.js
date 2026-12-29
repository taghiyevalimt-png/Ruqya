// 29.12 (growth): past 1000 breaks (each day off or one-day break is a row, none is ever removed) the check on waking read only the
// first 1000 of them (the server's limit), the list always «differed» and every return to the app read the whole copy again.
// The whole copy itself read the pages ordered by start time only: hundreds of breaks share one time and the database may put
// them in another order for each page — a break could be missed.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2026-12-28T08:00:00+00:00"; Object.assign(db.appts[0], { date: "2026-12-28", created_at: at, updated_at: at });
  for (let i = 0; i < 1100; i++) { const d = new Date(Date.UTC(2025, 0, 1 + (i % 700))).toISOString().slice(0, 10); db.breaks.push({ id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, title: "Fasilə", start_time: "13:00", end_time: "13:30", days: null, date_from: d, date_to: d, skip: null, mday: null, created_at: at }); }
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-29T09:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500);
    const pages = s.ctl.log.filter((l) => /^GET \/rest\/v1\/breaks\?/.test(l)); check(pages.length >= 2 && pages.every((l) => /order=[^&]*id/.test(decodeURIComponent(l))), "the pages of breaks have a fixed order: " + pages[0]);
    const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    const full = () => s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(l)).length;
    await hide(true); await p.clock.fastForward(300000); s.ctl.log.length = 0; await hide(false); await p.waitForTimeout(3000);
    check(full() === 0, "nothing changed: no whole copy on waking: " + full());
    await hide(true); await p.clock.fastForward(300000); db.breaks[1099].start_time = "14:00"; db.breaks[1099].end_time = "14:30"; s.ctl.log.length = 0; await hide(false); await p.waitForTimeout(3000);
    check(full() >= 1, "a break moved meanwhile is still noticed");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
