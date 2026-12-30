// 30.12: the calendar left on a past day, then «Pasiyentlər» → the patient's card → «Yeni qəbul yaz»: the form (its day at the bottom) came
// with that past day and the new booking was written for it — nobody waits for the patient, and it counted as «Uğurlu» at once.
// The day is today; a coming day chosen in the calendar stays, and so does «+» on a past day of the calendar itself.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); Object.assign(db.appts[0], { name: "Fərizə", phone: "050 234 56 78", date: "2026-12-28" });
  const s = await L.open(L.AGENT, { db, clock: "2026-12-30T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000); const run = (t) => p.clock.runFor(t);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    const from = async (day) => {
      await p.evaluate((d) => window.ruqyaOpen(d, false), day); await run(800);
      await p.click('#tabs [data-tab="patients"]'); await run(1500);
      await p.locator('#plist [data-act="patient"]').first().click(); await run(800);
      await p.locator('#sheet [data-act="repeat"]').first().click(); await run(800); await p.locator("#f-date").waitFor();
      return p.inputValue("#f-date"); };
    let d = await from("2027-01-05"); check(d === "2027-01-05", "a coming day stays: " + d);
    await p.click('#sheet [data-act="close"]'); await run(800);
    if (await p.locator('[data-act="draft-drop"]').count()) { await p.click('[data-act="draft-drop"]'); await run(300); }
    d = await from("2026-12-28"); check(d === "2026-12-30", "from a past day: today: " + d);
    await p.selectOption("#f-reader", L.R2); await p.fill("#f-time", "18:00"); await p.click('[data-act="save-appt"]'); await run(1500); await p.waitForTimeout(300);
    const a = db.appts.filter((x) => x.time === "18:00")[0]; check(a && a.date === "2026-12-30" && a.name === "Fərizə", "written for today: " + JSON.stringify(a && [a.date, a.name]));
    await p.evaluate(() => window.ruqyaOpen("2026-12-28", false)); await run(800); await p.click("#fab"); await run(800);
    check(await p.inputValue("#f-date") === "2026-12-28", "«+» on a past day of the calendar: that day, as before");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
