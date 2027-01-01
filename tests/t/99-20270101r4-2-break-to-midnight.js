// 01.01.2027: a break «22:00 – 00:00» was refused («Bitmə saatı başlamadan sonra olmalıdır»), though the day ends at 00:00 everywhere in the app.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const s = await L.open(L.OWNER, { db, clock: "2027-01-06T06:00:00Z" }), p = s.page; p.setDefaultTimeout(15000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.clock.runFor(3000);
    const go = async (a, b) => { await p.click("#fab"); await p.clock.runFor(900); await p.click('#sheet [data-act="kind"][data-id="brk"]'); await p.clock.runFor(700);
      await p.fill("#b-start", a); await p.fill("#b-end", b); await p.click('#sheet [data-act="save-break"]'); await p.clock.runFor(900); await p.waitForTimeout(150); await p.clock.runFor(900); };
    await go("22:00", "00:00"); check(db.breaks.length === 1 && db.breaks[0].start_time === "22:00" && db.breaks[0].end_time === "23:59", "until midnight: " + JSON.stringify(db.breaks));
    await p.clock.runFor(1700); await go("22:00", "21:00"); check(db.breaks.length === 1 && /sonra olmalıdır/.test(await p.textContent("#b-err")), "an end before the start is still refused");
    check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
