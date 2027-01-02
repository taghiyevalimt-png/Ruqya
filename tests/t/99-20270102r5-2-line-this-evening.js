// 02.01.2027: «Bir sətirlə yaz»: «bu axşam 7-də», «bu gecə saat 10» — «bu» stayed in the patient's name («Aysel bu») and, with the calendar
// on another day, the booking was written for that day instead of today. «bu cümə», «bu cümə axşamı», «bu gün» stay as they were.
const L = require("../lib");
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed(), clock: "2027-01-11T06:00:00Z" }), bad = [];   // a Monday
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.clock.runFor(2500);
    await p.click("#fab"); await p.clock.runFor(800); await p.evaluate(() => { const f = document.getElementById("f-more"); if (f) f.hidden = false; });
    const T = "050 234 56 78", D = "2027-01-11";
    await p.fill("#f-date", "2027-01-14");   // the form was opened on another day
    for (const [line, date, time, name] of [["Aysel " + T + " bu axşam 7-də Əli", D, "19:00", "Aysel"], ["Bu axşam saat 8 Aysel " + T, D, "20:00", "Aysel"], ["Aysel " + T + " bu gecə saat 10", D, "22:00", "Aysel"], ["Aysel " + T + " bu axsam 19:30", D, "19:30", "Aysel"],
      ["Aysel " + T + " bu günorta 1-də", D, "13:00", "Aysel"], ["Айсель " + T + " сегодня вечером в 8", D, "20:00", "Айсель"],
      ["Aysel " + T + " bu gün axşam 7-də", D, "19:00", "Aysel"], ["Aysel " + T + " bu cümə axşamı 11:00", "2027-01-14", "11:00", "Aysel"], ["Abu Axşamov " + T + " sabah 11:00", "2027-01-12", "11:00", "Abu Axşamov"]]) {
      await p.fill("#f-line", ""); await p.fill("#f-line", line); await p.clock.runFor(50);
      const v = await p.evaluate(() => ["f-date", "f-time", "f-name", "f-phone"].map((i) => document.getElementById(i).value)), w = [date, time, name, T];
      if (JSON.stringify(v) !== JSON.stringify(w)) bad.push(line + " → " + v.join(" | ")); }
    L.check(!bad.length, bad.join(" || ")); L.check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
