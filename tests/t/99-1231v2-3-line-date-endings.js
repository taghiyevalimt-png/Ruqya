// 31.12: «Bir sətirlə yaz»: «02.01-də», «02.01.2027-də», «2-го января» — the ending hid the date: the day stayed today («Айсель января» was the
// name). A time with an ending («10.30-da», «14.00-a») stays a time.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed(), clock: "2026-12-31T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.clock.runFor(2500);
    await p.click("#fab"); await p.clock.runFor(800);
    for (const [line, date, time, name] of [["Aysel 050 234 56 78 02.01-də 14:00", "2027-01-02", "14:00", "Aysel"], ["Aysel 050 234 56 78 02.01.2027-də 14:00", "2027-01-02", "14:00", "Aysel"], ["Aysel 15.01-ə 050 234 56 78 saat 3", "2027-01-15", "15:00", "Aysel"],
      ["Айсель 050 234 56 78 2-го января в 14:00", "2027-01-02", "14:00", "Айсель"], ["Айсель 050 234 56 78 31го декабря в 14:00", "2026-12-31", "14:00", "Айсель"],
      ["Aysel 050 234 56 78 sabah 10.30-da", "2027-01-01", "10:30", "Aysel"], ["Aysel 050 234 56 78 02.01 10.15-ə", "2027-01-02", "10:15", "Aysel"], ["Aysel 050 234 56 78 sabah 14.00-a", "2027-01-01", "14:00", "Aysel"], ["Aysel 050 234 56 78 sabah saat 12.05-də", "2027-01-01", "12:05", "Aysel"]]) {
      await p.fill("#f-line", ""); await p.fill("#f-line", line); await p.clock.runFor(50);
      const v = await p.evaluate(() => ["f-date", "f-time", "f-name", "f-phone"].map((i) => document.getElementById(i).value));
      check(JSON.stringify(v) === JSON.stringify([date, time, name, "050 234 56 78"]), line + " → " + v.join(" | ")); }
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
