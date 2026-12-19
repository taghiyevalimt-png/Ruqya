// 30.11 (future errors: traffic and the phone's copy): going back in the calendar loads older weeks — and the hourly
// full reload then kept reading that whole period for the rest of the session (from = state.loadedFrom), and the copy
// on the phone kept it. A year on, an admin who once looked at an old month would read a year of bookings every hour.
// Now the reload reads the usual window (or what the screen shows now); the patients' history follows the new edge,
// so no visit is lost or counted twice.
const { open, check, OWNER, seed, uuid, bakuToday, R1 } = require("../lib");
// the usual window: 45 days back or a week before the 1st of last month, whichever is earlier (index.html winFrom)
module.exports = async () => {
  const db = seed();
  for (const off of [-150, -130, -110, -20]) db.appts.push({ id: uuid(), reader_id: R1, date: bakuToday(off), time: "10:00", duration: 60, name: "Köhnə Xanım", phone: "050 777 88 99", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: bakuToday(off) + "T06:00:00Z", updated_at: bakuToday(off) + "T06:00:00Z" });
  const s = await open(OWNER, { db, clock: Date.now() });
  try {
    const p = s.page, froms = [];
    p.on("request", (r) => { const m = /\/rest\/v1\/appts\?select=\*&date=gte\.(\d{4}-\d{2}-\d{2})&order=date\.desc/.exec(decodeURIComponent(r.url())); if (m) froms.push(m[1]); });
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const visits = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
      const t = await p.evaluate(() => [...document.querySelectorAll("#plist .prow")].filter((r) => /Köhnə Xanım/.test(r.textContent)).map((r) => r.textContent).join("")); const m = /(\d+) dəfə gəlib/.exec(t); return m ? +m[1] : -1; };
    check(await visits() === 4, "4 visits at the start");
    // the usual window as index.html winFrom has it: 45 days back or a week before the 1st of last month, whichever is earlier
    // (17.12: «50 days back» was wrong from the 17th of a month on — the week before the 1st of last month is further back)
    const t0 = bakuToday(), m1 = new Date(Date.UTC(+t0.slice(0, 4), +t0.slice(5, 7) - 2, 1) - 7 * 864e5).toISOString().slice(0, 10), usual = m1 < bakuToday(-45) ? m1 : bakuToday(-45);
    // back 5 months in the calendar, then back to today
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    for (let i = 0; i < 155; i++) await p.click('#top [data-act="shift"][data-n="-1"]').catch(() => {});
    await p.waitForTimeout(2500);
    check(await visits() === 4, "after going back: still 4");
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    await p.click('#top [data-act="month"]'); await p.waitForTimeout(500); await p.click('#sheet .ghost[data-act="m-pick"]'); await p.waitForTimeout(500);
    const hd = await p.textContent("#top"); check(/\d/.test(hd), "back on today: " + hd.slice(0, 60));
    // the hourly full reload
    froms.length = 0;
    await p.clock.fastForward(121 * 60e3); await p.waitForTimeout(3000);   // 19.12: with no live line the whole copy comes every 2 h (17.12 rule), not 1 h
    check(froms.length >= 1 && froms.every((f) => f >= usual), "the hourly reload reads the usual window (from " + usual + " on), not the old months: " + JSON.stringify(froms));
    check(await visits() === 4, "the patient still has 4 visits after the reload (history follows the edge)");
    await p.clock.fastForward(45e3); await p.waitForTimeout(1500);   // the copy is written when the phone is idle (every 20 s)
    const kept = await p.evaluate(() => { try { const o = JSON.parse(localStorage.getItem("ruqya.cache.v1") || "{}"); return (o.s && o.s.appts || []).map((a) => a.date).sort()[0] || ""; } catch (e) { return "?"; } });
    check(!kept || kept >= usual, "the copy on the phone keeps only the usual window: oldest " + kept);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
