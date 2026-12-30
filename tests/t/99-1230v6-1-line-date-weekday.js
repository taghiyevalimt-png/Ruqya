// 30.12 (time and dates): «Bir sətirlə yaz» — a day two months ahead or more, written with its weekday: «01.03 bazar ertəsi 14:00» became
// the coming Monday at 13:03 (01.03 was read as the time, the real 14:00 was «not understood») — written for the wrong day.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), clock: "2026-12-31T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.clock.runFor(2500);
    await p.click("#fab"); await p.clock.runFor(600); await p.locator("#f-line").waitFor();
    for (const [t, d, tm] of [
      ["01.03 bazar ertəsi 14:00 Aysel 050 234 56 78", "2027-03-01", "14:00"], ["Aysel 050 234 56 78 14:00 12.03 cümə", "2027-03-12", "14:00"],
      ["Aysel 050 234 56 78 01.10 cümə 15.30", "2027-10-01", "15:30"], ["Aysel 050 234 56 78 2.10 şənbə saat 3", "2027-10-02", "15:00"],
      ["Aysel 050 234 56 78 12.03 пятница в 14:00", "2027-03-12", "14:00"],
      // unchanged: with no other time in the line it is the time
      ["Aysel 050 234 56 78 sabah 12.05", "2027-01-01", "12:05"], ["Aysel 050 234 56 78 cümə 14.10", "2027-01-01", "14:10"],
      ["Aysel 050 234 56 78 cümə 1.01 14:00", "2027-01-01", "14:00"], ["Aysel 050 234 56 78 12.03 14:00", "2027-03-12", "14:00"]]) {
      await p.fill("#f-line", ""); await p.fill("#f-line", t);
      const v = await p.evaluate(() => ["f-date", "f-name", "f-time", "f-phone"].map((i) => document.getElementById(i).value));
      check(v[0] === d && v[1] === "Aysel" && v[2] === tm && v[3].replace(/\D/g, "") === "0502345678", "«" + t + "» → " + JSON.stringify(v));
    }
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
