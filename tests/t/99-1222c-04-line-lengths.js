// 22.12: the one-line entry. A date or a time right before a length or a number was taken for the beginning of the number:
// «… 25.12 050 200 34 05 saat 14:30» — «05 saat» became 5 hours and the number lost its last two digits; «14:00 1.5 saat»
// became the 1st of May. «в 2 часа 30 минут» (14:30) became a length of 2.5 hours with no time (since the fix of 22.12).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.readers.push({ id: "aaaaaaaa-0000-4000-8000-000000000003", name: "Ruhanə", archived: false, created_at: "2026-11-03T00:00:00Z", color: "#4a7fc9" });
  const s = await L.open(L.AGENT, { db }), RU = "aaaaaaaa-0000-4000-8000-000000000003";
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    const d1 = L.bakuToday(1), d9 = L.bakuToday(9), dm = d9.slice(8) + "." + d9.slice(5, 7), dy = dm + "." + d9.slice(2, 4), bad = [];
    const go = async (line, want) => { await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.fill("#f-line", line); await p.waitForTimeout(120);
      const g = await p.evaluate(() => { const v = (i) => document.getElementById(i).value; return { name: v("f-name"), phone: v("f-phone").replace(/\D/g, "").slice(-9), date: v("f-date"), time: v("f-time"), dur: v("f-dur"), reader: v("f-reader") }; });
      for (const k in want) if (g[k] !== want[k]) bad.push("«" + line + "» " + k + ": " + g[k] + " (expected " + want[k] + ")");
      await p.fill("#f-line", ""); await p.fill("#f-name", ""); await p.fill("#f-phone", ""); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(350); };
    await go("Aysel " + dm + " 050 200 34 05 saat 14:30 Əli", { name: "Aysel", phone: "502003405", date: d9, time: "14:30", dur: "90", reader: L.R1 });
    await go("Aysel " + dy + " +994 70 200 34 05 saat 14:30 Əli", { phone: "702003405", date: d9, time: "14:30", dur: "90" });
    await go("Aysel sabah 14:00 1.5 saat 050 111 22 33 Əli", { name: "Aysel", phone: "501112233", date: d1, time: "14:00", dur: "90" });
    await go("Aysel 050 111 22 33 saat 14 1.5 saat sabah Əli", { name: "Aysel", date: d1, time: "14:00", dur: "90" });
    await go("Лейла 050 111 22 33 завтра в 2 часа 30 минут Али", { name: "Лейла", date: d1, time: "14:30", dur: "90" });
    await go("Лейла завтра в 2 часа Али 2 часа 050 111 22 33", { name: "Лейла", date: d1, time: "14:00", dur: "120" });
    await go("Aysel 050 111 22 33 sabah 14:00 1 saat 30 dəq Əli", { date: d1, time: "14:00", dur: "90" });   // as before
    await go("Лейла 050 111 22 33 завтра 14:00 Руханэ", { name: "Лейла", reader: RU });   // «х» is also h
    check(!bad.length, bad.join("\n"));
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
