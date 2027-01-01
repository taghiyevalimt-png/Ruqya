// 01.01.2027: «Bir sətirlə yaz»: «axşam saat 8», «вечером в 8», «gecə 11-də» were written for the morning (08:00) with «axşam» in the patient's name;
// «10.04 şənbə 9-da» took the date for the time (10:04). «cümə axşamı» stays Thursday, a woman named Səhər keeps her name.
const L = require("../lib"); let bad = [];
module.exports = async () => {
  bad = []; const s = await L.open(L.AGENT, { db: L.seed(), clock: "2026-12-31T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.clock.runFor(2500);
    await p.click("#fab"); await p.clock.runFor(800); const T = "050 234 56 78";
    for (const [line, date, time, name] of [["Aysel " + T + " sabah axşam saat 8", "2027-01-01", "20:00", "Aysel"], ["Aysel " + T + " sabah saat 8 axşam", "2027-01-01", "20:00", "Aysel"], ["Axşam 9-da Aysel " + T, "2026-12-31", "21:00", "Aysel"],
      ["Айсель " + T + " завтра вечером в 8", "2027-01-01", "20:00", "Айсель"], ["Aysel " + T + " sabah gecə 11-də", "2027-01-01", "23:00", "Aysel"], ["Айсель " + T + " завтра в 11 ночи", "2027-01-01", "23:00", "Айсель"], ["Aysel " + T + " sabah axşam 8 yarımda", "2027-01-01", "20:30", "Aysel"],
      ["Aysel " + T + " sabah axşam 20:00", "2027-01-01", "20:00", "Aysel"], ["Aysel " + T + " sabah səhər 10:00", "2027-01-01", "10:00", "Aysel"], ["Айсель " + T + " завтра утром в 9", "2027-01-01", "09:00", "Айсель"], ["Aysel " + T + " sabah günorta saat 2", "2027-01-01", "14:00", "Aysel"],
      ["Aysel " + T + " 10.04 şənbə 9-da", "2027-04-10", "09:00", "Aysel"],
      // as before
      ["Aysel " + T + " cümə axşamı saat 8-də", "2027-01-07", "08:00", "Aysel"], ["Aysel " + T + " çərşənbə axşamı axşam 8-də", "2027-01-05", "20:00", "Aysel"], ["Səhər " + T + " sabah saat 10", "2027-01-01", "10:00", "Səhər"], ["Səhər Əliyeva sabah 11:00 " + T, "2027-01-01", "11:00", "Səhər Əliyeva"], ["Əliyeva Səhər 11:00 sabah " + T, "2027-01-01", "11:00", "Əliyeva Səhər"],
      ["Aysel " + T + " sabah saat 8", "2027-01-01", "08:00", "Aysel"], ["Айсель " + T + " завтра в 8 вечера", "2027-01-01", "20:00", "Айсель"]]) {
      await p.fill("#f-line", ""); await p.fill("#f-line", line); await p.clock.runFor(50);
      const v = await p.evaluate(() => ["f-date", "f-time", "f-name", "f-phone"].map((i) => document.getElementById(i).value));
      if (JSON.stringify(v) !== JSON.stringify([date, time, name, T])) bad.push(line + " → " + v.join(" | ")); }
    L.check(!bad.length, bad.join(" || ")); L.check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
