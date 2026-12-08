// Owner 28.11: «пишут сеанс на 16:00, потом после отправления в вотсап специалисту замечают что написано 16:30».
// The stored time was the half hour under the finger (the lower half of an hour box is :30, but only whole hours
// were named). Now the half hours are named on the calendar and the save button says the time it will write,
// following every change of the time and the day.
const { open, check, OWNER, seed, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed(); db.appts = [];
  const s = await open(OWNER, { db, viewport: { width: 390, height: 760 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    const labs = await p.$$eval("#cal .axis span", (xs) => xs.map((x) => x.textContent.trim()));
    check(labs.indexOf("16:00") >= 0 && labs.indexOf("16:30") < 0 && labs.indexOf("17:00") === labs.indexOf("16:00") + 1, "08.12 (owner, queue 27): whole hours only on the calendar: " + labs.slice(7, 11));
    // tap the lower half of the 16:00 box: the button says 16:30 before saving
    const y = await p.evaluate(() => { const c = document.getElementById("cal"), xs = [...c.querySelectorAll(".axis span")], a = xs.find((x) => x.textContent.trim() === "16:00"), b = xs.find((x) => x.textContent.trim() === "17:00");
      a.scrollIntoView({ block: "center" }); const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return (r.top + r.bottom + q.top + q.bottom) / 4 + 6; });   /* just under the 16:30 line (no 16:30 label since 08.12) */
    await p.mouse.click(250, y); await p.locator("#f-sum").waitFor(); await p.click("#f-sum"); await p.locator("#f-time").waitFor();   /* 08.12: short form, opened */
    const t0 = await p.inputValue("#f-time"), b0 = (await p.textContent('#sheet [data-act="save-appt"]')).trim();
    check(t0 === "16:30" && b0 === "Yaz · 16:30", "the button shows the time under the finger: " + t0 + " / " + b0);
    await p.fill("#f-time", "16:00");
    check((await p.textContent('#sheet [data-act="save-appt"]')).trim() === "Yaz · 16:00", "the button follows the time field");
    await p.fill("#f-date", bakuToday(1)); await p.dispatchEvent("#f-date", "change");
    check(/^Yaz · 16:00, \d+ \S+$/.test((await p.textContent('#sheet [data-act="save-appt"]')).trim()), "another day is named too: " + (await p.textContent('#sheet [data-act="save-appt"]')));
    await p.fill("#f-name", "Saat Yoxla"); await p.fill("#f-phone", "050 111 22 33");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
    const a = db.appts.find((x) => x.name === "Saat Yoxla");
    check(a && a.time === "16:00" && a.date === bakuToday(1), "stored exactly what the button said: " + (a && a.time + " " + a.date));
  } finally { await s.close(); }
};
