// 30.11 (future errors: the free plan's 5 GB of traffic a month): the VIP / «mine» marks were asked for again on every
// redraw a minute after the last time — 610 answers a day on 30.11, each with all of the person's own patients (a
// year on: ~3000 rows for a busy agent, ~100 MB a day for the marks alone). They change slowly (a new patient, a 5th
// visit): now at most every 15 minutes; «Pasiyentlər» reads them when opened 2 minutes after the last time.
const { open, check, AGENT } = require("../lib");
module.exports = async () => {
  const s = await open(AGENT, { clock: Date.now() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    const n = () => (s.ctl.rpc || []).filter((f) => f === "ruqya_patient_marks").length;
    const n0 = n();
    check(n0 >= 1, "marks read at the start: " + n0);
    // 30 minutes on the calendar: the screen redraws every minute (the minute tick)
    for (let i = 0; i < 30; i++) { await p.clock.fastForward(60e3); await p.waitForTimeout(60); }
    await p.waitForTimeout(500);
    const cal = n() - n0;
    // 19.12 (8): with nothing changed they are not read again at all (marksSig; 3 hours as the safety net) — 17.12 meant it
    // already («once an hour with no booking changed»), any redraw counted as a change
    check(cal <= 2, "30 minutes on the calendar: the marks not read every minute: " + cal);
    // opening «Pasiyentlər» more than 2 minutes after the last read: fresh marks; at once again: none
    await p.clock.fastForward(3 * 60e3); await p.waitForTimeout(100);
    const n1 = n(); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    check(n() - n1 === 1, "«Pasiyentlər» opened 3 minutes later: the marks read again: " + (n() - n1));
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(200); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    check(n() - n1 === 1, "opened again at once: not read again: " + (n() - n1));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
