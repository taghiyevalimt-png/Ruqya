// 29.12 (time and dates): a booking form opened by a tap on the calendar (its hour chosen, the day folded away) and still open
// at midnight went over to the new day without a word: 21:30 of 31 December was written for 21:30 of 1 January. With an hour
// chosen it stays on its day and the button says that day; a form without an hour goes to the new day as before.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const s = await L.open(L.OWNER, { db, clock: "2026-12-31T19:50:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000); const run = (t) => p.clock.runFor(t);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    await p.click("#fab"); await run(600); await p.locator("#f-date").waitFor();
    await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Gecə"); await p.fill("#f-phone", "050 234 56 78"); await p.fill("#f-time", "21:30");
    check(await p.inputValue("#f-date") === "2026-12-31", "opened on 31 December");
    await run(14 * 60000);   // 00:04, 1 January 2027
    check(await p.inputValue("#f-date") === "2026-12-31", "the chosen hour stays on its day: " + await p.inputValue("#f-date"));
    const b = await p.textContent('#sheet [data-act="save-appt"]');
    check(/21:30, 31 dekabr/.test(b), "the button names the day: " + b);
    await p.click('#sheet [data-act="save-appt"]'); await run(1500); await p.waitForTimeout(300);
    const a = db.appts.find((x) => x.name === "Gecə");
    check(a && a.date === "2026-12-31" && a.time === "21:30", "written for its day: " + JSON.stringify(a && [a.date, a.time]));
    await p.evaluate(() => window.ruqyaOpen("2027-01-01", false)); await run(800);
    await p.click("#fab"); await run(600); await p.locator("#f-date").waitFor();
    await p.clock.fastForward(24 * 3600000); await run(61000);
    check(await p.inputValue("#f-date") === "2027-01-02", "without an hour it goes to the new day, as before: " + await p.inputValue("#f-date"));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
