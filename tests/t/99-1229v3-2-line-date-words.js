// 29.12 (time and dates): «Bir sətirlə yaz». «yanvarın 5-nə» (the usual way to say it) was not a date: the day stayed today and the
// patient became «Aysel yanvarın»; «1 yanvar cümə», «sabah cümə» made the patient «cümə Aysel».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), clock: "2026-12-29T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.clock.runFor(2500);
    await p.click("#fab"); await p.clock.runFor(600); await p.locator("#f-line").waitFor();
    for (const [t, d, n] of [
      ["Aysel 050 234 56 78 yanvarın 5-nə 14:00", "2027-01-05", "Aysel"], ["Aysel yanvarın 5-i 050 234 56 78 14:00", "2027-01-05", "Aysel"],
      ["Aysel 5-i yanvar 14:00 050 234 56 78", "2027-01-05", "Aysel"], ["dekabrın 31-nə 14:00 Aysel 050 234 56 78", "2026-12-31", "Aysel"],
      ["1 yanvar cümə 14:00 Aysel 050 234 56 78", "2027-01-01", "Aysel"], ["5 yanvar çərşənbə axşamı 14:00 Aysel 050 234 56 78", "2027-01-05", "Aysel"],
      ["sabah çərşənbə 14:00 Aysel 050 234 56 78", "2026-12-30", "Aysel"],
      // unchanged: names that look like these words
      ["Cümə 1 yanvar 14:00 050 234 56 78", "2027-01-01", "Cümə"], ["Martin 5 yanvar 14:00 050 234 56 78", "2027-01-05", "Martin"], ["Mayın Quliyeva 5 yanvar 14:00 050 234 56 78", "2027-01-05", "Mayın Quliyeva"]]) {
      await p.fill("#f-line", ""); await p.fill("#f-line", t);
      const v = await p.evaluate(() => ["f-date", "f-name", "f-time", "f-phone"].map((i) => document.getElementById(i).value));
      check(v[0] === d && v[1] === n && v[2] === "14:00" && v[3].replace(/\D/g, "") === "0502345678", "«" + t + "» → " + JSON.stringify(v));
    }
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
