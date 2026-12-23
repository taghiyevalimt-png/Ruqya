// 23.12 (time ahead): the one-line entry «Bir sətirlə yaz» in the last days of December.
// 1) «3 yanvar 2027»: the year after a month's name stayed in the line. Before the number it became its beginning — the phone
//    field got «2027 0501112233» (no warning at all) or «2027 050 111»; the year itself was not used («5 mart 2028» → 2027).
// 2) «gələn cümə», «bu cümə», «в следующую пятницу»: the word before the weekday went into the patient's name («Aysel gələn»);
//    «gələn həftə cümə» was the coming Friday instead of the Friday of the next week.
// 3) «3 İyun» / «3 İyul» (the phone's keyboard writes the capital İ) was not a date.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), clock: "2026-12-29T08:00:00Z" });   // Tuesday
  try {
    const p = s.page; p.setDefaultTimeout(8000);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.clock.runFor(1500);
    await p.click("#fab"); await p.clock.runFor(800); await p.locator("#f-line").waitFor();
    const bad = [];
    for (const [t, name, phone, date] of [
      ["Aysel 3 yanvar 2027 0501112233 14:00", "Aysel", "0501112233", "2027-01-03"],
      ["Aysel 3 yanvar 2027 050 111 22 33 14:00", "Aysel", "050 111 22 33", "2027-01-03"],
      ["Aysel 3 yanvar 2027-ci il 14:00 050 111 22 33", "Aysel", "050 111 22 33", "2027-01-03"],
      ["Айсель 3 января 2027 года 14:00 050 111 22 33", "Айсель", "050 111 22 33", "2027-01-03"],
      ["Aysel 050 111 22 33 5 mart 2028 14:00", "Aysel", "050 111 22 33", "2028-03-05"],
      ["Aysel 050 111 22 33 gələn cümə 14:00", "Aysel", "050 111 22 33", "2027-01-01"],
      ["Aysel 050 111 22 33 bu cümə 14:00", "Aysel", "050 111 22 33", "2027-01-01"],
      ["Айсель 050 111 22 33 в следующую пятницу 14:00", "Айсель", "050 111 22 33", "2027-01-01"],
      ["Aysel gələn həftə cümə axşamı 14:00 050 111 22 33", "Aysel", "050 111 22 33", "2027-01-07"],
      ["Aysel gələn həftə cümə 14:00 050 111 22 33", "Aysel", "050 111 22 33", "2027-01-08"],
      ["Aysel 050 111 22 33 3 İyun 14:00", "Aysel", "050 111 22 33", "2027-06-03"],
      // as before
      ["Aysel 050 111 22 33 3 yanvar 14:00", "Aysel", "050 111 22 33", "2027-01-03"],
      ["Aysel 050 111 22 33 05.01 14:00", "Aysel", "050 111 22 33", "2027-01-05"],
      ["Aysel 050 111 22 33 31 dekabr 14:00", "Aysel", "050 111 22 33", "2026-12-31"],
      ["Aysel 050 111 22 33 bu gün 14:00", "Aysel", "050 111 22 33", "2026-12-29"],
      ["Aysel 050 111 22 33 cümə 14:00", "Aysel", "050 111 22 33", "2027-01-01"],
    ]) {
      await p.fill("#f-line", ""); await p.fill("#f-line", t); await p.clock.runFor(100);
      const g = await p.evaluate(() => ["f-name", "f-phone", "f-date", "f-time"].map((i) => document.getElementById(i).value).concat(document.querySelector("#f-lineinfo .bad") ? "red" : ""));
      const w = [name, phone, date, "14:00", ""]; if (g.join("|") !== w.join("|")) bad.push("«" + t + "» → " + g.join(" | "));
    }
    check(!bad.length, bad.join("\n      "));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
