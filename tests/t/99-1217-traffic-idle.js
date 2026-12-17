// 17.12 (traffic review): with nothing changed, the patients' marks are read once an hour (were every 15 minutes:
// 27 answers a day per phone, growing with years of patients); registrations every 30 minutes while the live line is
// up (every 5: they come by the live line anyway). A changed booking still brings the marks in at the 15-minute step.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed(), rt: true, clock: Date.now() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    s.ctl.log.length = 0;
    for (let i = 0; i < 10; i++) { await p.clock.fastForward(5 * 60000); await p.waitForTimeout(250); }   // 50 minutes, nothing changes
    const marks = s.ctl.log.filter((l) => /ruqya_patient_marks/.test(l)).length, regs = s.ctl.log.filter((l) => /^GET \/rest\/v1\/registrations/.test(l)).length;
    check(marks <= 1, "50 quiet minutes: the marks re-read at most once (was 3): " + marks);
    check(regs <= 2, "50 quiet minutes with the live line up: registrations re-read at most twice (was 10): " + regs);
    // a booking changes on another phone: the marks are read at the next 15-minute step
    const a = s.db.appts[0]; a.name = "Dəyişdi"; a.updated_at = new Date(Date.now() + 3600e3).toISOString(); s.ctl.rt("UPDATE", "appts", a, { id: a.id });
    s.ctl.log.length = 0;
    for (let i = 0; i < 4; i++) { await p.clock.fastForward(5 * 60000); await p.waitForTimeout(250); }
    check(s.ctl.log.filter((l) => /ruqya_patient_marks/.test(l)).length >= 1, "after a change the marks are read again within 20 minutes");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
