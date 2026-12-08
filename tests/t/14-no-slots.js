// 08.12 (queue 3): the free times are buttons (a taken one is not offered); a taken time typed by hand is still refused with the red message under the form.
const { open, check, AGENT, R1, bakuToday } = require("../lib");
module.exports = async () => {
  const s = await open(AGENT, { clock: bakuToday() + "T04:00:00Z" });   // 08:00 in Baku: the day's free times are ahead
  try {
    const p = s.page;
    await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.waitForTimeout(3200);
    await p.click("#fab"); await p.waitForSelector("#f-reader");
    await p.selectOption("#f-reader", R1);
    // 08.12 (owner, queue 3): the free times of the chosen specialist are buttons now; the taken 10:00–11:30 is not offered
    const offered = await p.$$eval('#f-slots [data-act="pick-time"]', (bs) => bs.map((b) => b.dataset.t));
    check(offered.length > 0 && offered.indexOf("10:30") < 0 && offered.indexOf("10:00") < 0, "free time buttons, the taken time not among them: " + offered.join(","));
    await p.fill("#f-time", "10:30"); await p.fill("#f-name", "Üst-üstə"); await p.fill("#f-phone", "050 999 00 11");
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(300);
    const err = await p.textContent("#f-err");
    check(/məşğuldur/.test(err) && /Test Pasiyent/.test(err), "taken time refused with the red message: " + err);
    check(await p.isVisible("#f-err"), "message visible");
    check(!s.db.appts.some((a) => a.name === "Üst-üstə"), "not saved");
    await p.fill("#f-time", "14:00");
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(900);
    check(s.db.appts.some((a) => a.name === "Üst-üstə" && a.time === "14:00"), "free time saved");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
