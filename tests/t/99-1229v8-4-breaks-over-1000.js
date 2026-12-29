// 29.12 (growth): breaks are never deleted by themselves; past 1000 rows they are read in pages. Ordered by the start time alone, equal
// times may come in another order on each page (PostgreSQL: 149 of 2300 never came) — bookings went into breaks that exist;
// and the check on waking read only the first 1000, saw «a difference» and loaded everything again each time.
const L = require("../lib"), { check, R1 } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday();
  db.breaks = []; for (let i = 0; i < 1300; i++) { const d = L.bakuToday(-400 + (i % 390)); db.breaks.push({ id: L.uuid(), title: "F" + i, start_time: "13:00:00", end_time: "14:00:00", reader_id: R1, days: null, date_from: d, date_to: d, skip: null, mday: null, created_at: t + "T00:00:00Z" }); }
  const s = await L.open(L.OWNER, { db, clock: Date.now() });
  try {
    const p = s.page, rq = []; p.on("request", (r) => { const u = decodeURIComponent(r.url()); if (r.method() === "GET" && /rest\/v1\/(breaks|stat_edits)/.test(u)) rq.push(u.replace(/^.*v1\//, "")); });
    await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    const b0 = rq.filter((u) => /^breaks/.test(u)); check(b0.length >= 2 && b0.every((u) => /order=start_time\.asc,id\.asc/.test(u)), "the pages are cut from one firm order: " + b0.map((u) => u.slice(0, 90)).join(" | "));
    // asleep for two minutes and back: nothing changed, so no full load (a full load asks for the breaks by start_time)
    rq.length = 0; const vis = (v) => p.evaluate((v) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => v === "hidden" }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
    await vis("hidden"); await p.clock.fastForward(120000); await vis("visible"); await p.waitForTimeout(3500);
    check(rq.some((u) => /^breaks/.test(u)), "(the check on waking ran)"); check(!rq.some((u) => /^breaks.*order=start_time/.test(u)), "nothing changed — no full load: " + rq.map((u) => u.slice(0, 50)).join(" | "));
  } finally { await s.close(); }
};
