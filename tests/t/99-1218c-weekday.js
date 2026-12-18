// 18.12 (round 6), «Bir sətirlə yaz»:
// 1) a weekday named on that same weekday («cümə» / «в пятницу» typed on a Friday) meant TODAY; it means the NEXT
//    such day (+7) — for today people write «bu gün» / «сегодня» (lead's decision, owner: «делай как считаешь нужным»);
// 2) weekday endings: «cüməyə», «şənbəyə», «bazara», «bazar ertəsinə», «çərşənbəyə», «cümə-günü» were not a day
//    (the day stayed today and the word went into the name); «cümə axşamına» became Friday (read as «cümə»).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const run = async (clock, cases) => {
    const db = L.seed(); db.appts = [];
    const s = await L.open(L.AGENT, { db, clock });
    try {
      const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      const line = async (t) => { await p.fill("#f-line", ""); await p.waitForTimeout(80); await p.fill("#f-line", t); await p.waitForTimeout(200);
        return p.evaluate(() => { const v = (id) => (document.getElementById(id) || {}).value || "";
          return { name: v("f-name"), phone: v("f-phone"), date: v("f-date"), time: v("f-time").slice(0, 5) }; }); };
      const bad = [];
      for (const [day, date, name] of cases) { const nm = name || "Aysel", t = nm + " 050 111 22 33 " + day + " 15:00", r = await line(t);
        if (r.date !== date) bad.push("«" + day + "» date=" + r.date + " (want " + date + ")");
        if (r.name !== nm) bad.push("«" + day + "» name «" + r.name + "»");
        if (r.time !== "15:00") bad.push("«" + day + "» time=" + r.time); }
      check(!bad.length, clock + ":\n  " + bad.join("\n  "));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  };
  // Friday 18.12.2026, 09:00 Baku
  await run("2026-12-18T05:00:00Z", [
    ["cümə", "2026-12-25"], ["Cümə günü", "2026-12-25"], ["cüməyə", "2026-12-25"], ["cümə-günü", "2026-12-25"],
    ["в пятницу", "2026-12-25", "Анна"], ["пятница", "2026-12-25", "Анна"], ["bu gün", "2026-12-18"], ["сегодня", "2026-12-18", "Анна"],
    ["cümə axşamı", "2026-12-24"], ["cümə axşamına", "2026-12-24"], ["cümə axşamı günü", "2026-12-24"], ["в четверг", "2026-12-24", "Анна"],
    ["şənbə", "2026-12-19"], ["şənbəyə", "2026-12-19"], ["şənbə günü", "2026-12-19"], ["в субботу", "2026-12-19", "Анна"],
    ["bazar", "2026-12-20"], ["bazara", "2026-12-20"], ["bazar günü", "2026-12-20"], ["в воскресенье", "2026-12-20", "Анна"],
    ["bazar ertəsi", "2026-12-21"], ["bazar ertəsinə", "2026-12-21"], ["bazar ertəsi günü", "2026-12-21"], ["в понедельник", "2026-12-21", "Анна"],
    ["çərşənbə axşamı", "2026-12-22"], ["çərşənbə axşamına", "2026-12-22"], ["во вторник", "2026-12-22", "Анна"],
    ["çərşənbə", "2026-12-23"], ["çərşənbəyə", "2026-12-23"], ["çərşənbə günü", "2026-12-23"], ["в среду", "2026-12-23", "Анна"],
  ]);
  // Monday 21.12.2026 and Thursday 24.12.2026: the same day again is next week; «cümə axşamı» is not «cümə»
  await run("2026-12-21T05:00:00Z", [["bazar ertəsi", "2026-12-28"], ["в понедельник", "2026-12-28", "Анна"], ["bazar ertəsinə", "2026-12-28"], ["cümə", "2026-12-25"], ["bu gün", "2026-12-21"]]);
  await run("2026-12-24T05:00:00Z", [["cümə axşamı", "2026-12-31"], ["в четверг", "2026-12-31", "Анна"], ["cümə", "2026-12-25"], ["cümə axşamına", "2026-12-31"]]);
};
