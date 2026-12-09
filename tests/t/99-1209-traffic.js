// 09.12 21:54 (owner: «исправляй проблемы, которые могут помешать использованию бесплатного 500 мб ещё два года»).
// The database is 23 MB and grows ~0.5 MB a week (≈ 75 MB in two years) — far from 500 MB. The tighter limit of the free
// plan is the traffic (5 GB a month for the whole organisation): the live logs of 09.12 showed ~440 reads of the whole
// copy (~0.5 MB each) a day by 15 phones — every return to the app after 30 minutes and every hour on screen.
// Now: back after 30 minutes → only what changed while the last whole copy is younger than 2 hours; on screen the whole
// copy every 3 hours (the live line and «what changed» every 3 minutes keep it fresh); older → the whole copy as before.
const { open, check, OWNER, bakuToday } = require("../lib");
const full = (log) => log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&date=gte\./.test(x)).length;
const poll = (log) => log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&updated_at=gt\./.test(x) || /^HEAD \/rest\/v1\/appts/.test(x)).length;
const hide = (p, on) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, on);
module.exports = async () => {
  const s = await open(OWNER, { clock: bakuToday() + "T05:00:00Z", rt: true });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // back after 40 minutes: only what changed
    s.ctl.log.length = 0;
    await hide(p, true); await p.clock.fastForward(40 * 60000); await hide(p, false); await p.waitForTimeout(1500);
    check(full(s.ctl.log) === 0 && poll(s.ctl.log) >= 1, "back after 40 min: only what changed, not the whole copy: " + s.ctl.log.filter((x) => /appts/.test(x)).join(" | "));
    // on screen for an hour and a half: still no whole copy (it was read every hour)
    s.ctl.log.length = 0;
    for (let i = 0; i < 9; i++) { await p.clock.fastForward(10 * 60000); await p.waitForTimeout(300); }
    check(full(s.ctl.log) === 0 && poll(s.ctl.log) >= 3, "1.5 h on screen: «what changed» every few minutes, no whole copy: " + full(s.ctl.log) + " / " + poll(s.ctl.log));
    // back after 2.5 hours: the whole copy
    s.ctl.log.length = 0;
    await hide(p, true); await p.clock.fastForward(150 * 60000); await hide(p, false); await p.waitForTimeout(2000);
    check(full(s.ctl.log) >= 1, "back after 2.5 h: the whole copy again: " + full(s.ctl.log));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
