// 29.11 (future traffic): while the live line is down (here it always is — the test closes every WebSocket), the app
// read the whole copy of bookings every minute. Now each minute only «what changed» (updated_at), and the whole copy
// at most every 10 minutes (09.12: 30 minutes; 17.12: 2 hours); a change made on another phone still shows within a minute.
const { open, check, OWNER, seed, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed();
  const s = await open(OWNER, { db, clock: new Date().toISOString() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    s.ctl.log.length = 0;
    const r0 = db.appts.find((a) => a.date === bakuToday()) || db.appts[0];
    for (let i = 0; i < 5; i++) { await p.clock.runFor(60000); await p.waitForTimeout(400); }
    const full = s.ctl.log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(x)), light = s.ctl.log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&updated_at=gt/.test(x));
    check(full.length === 0 && light.length >= 4, "5 minutes with the line down: no whole copy, a light check each minute: full " + full.length + ", light " + light.length);
    // a change on another phone shows within a minute
    r0.name = "Dəyişdi Başqa Telefonda"; r0.updated_at = new Date(Date.now() + 5 * 60000).toISOString();
    await p.clock.runFor(61000); await p.waitForTimeout(800);
    check(/Dəyişdi Başqa Telefonda/.test(await p.textContent("body")) || r0.date !== bakuToday(), "a change elsewhere shows within a minute");
    // 09.12 21:54 (traffic of the free plan): the whole copy every 30 minutes now (was 10)
    for (let i = 0; i < 6; i++) { await p.clock.runFor(60000); await p.waitForTimeout(300); }
    check(s.ctl.log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(x)).length === 0, "no whole copy after 12 minutes any more");
    // 17.12 (traffic review: 13 whole copies a day per phone while the line was down): every 2 hours now
    for (let i = 0; i < 4; i++) { await p.clock.fastForward(5 * 60000); await p.waitForTimeout(300); }
    check(s.ctl.log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(x)).length === 0, "no whole copy after 32 minutes (17.12)");
    for (let i = 0; i < 18; i++) { await p.clock.fastForward(5 * 60000); await p.waitForTimeout(200); }
    const full2 = s.ctl.log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(x));
    check(full2.length >= 1 && full2.length <= 2, "the whole copy again after 2 hours: " + full2.length);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
