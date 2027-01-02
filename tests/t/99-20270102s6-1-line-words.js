// 02.01.2027 (round 10): «Bir sətirlə yaz»: (1) «2 saat» taken out of the line left the booking 2 h long; (2) «Əliyev Loğman 050… Əli» was written for Loğman, the
// patient was «Əliyev Əli»; (3) «Dr. Günel» (two words) and «xanım» after a specialist went into the patient's name; (4) «o biri gün», «birisi gün» — the day stayed
// today; (5) «3 часа дня» was a length of 3 hours with no time.
const L = require("../lib"), R3 = "aaaaaaaa-0000-4000-8000-000000000003", R4 = "aaaaaaaa-0000-4000-8000-000000000004";
module.exports = async () => {
  const db = L.seed(), bad = []; db.appts = []; db.readers.push({ ...db.readers[1], id: R3, name: "Dr. Günel" }, { ...db.readers[1], id: R4, name: "Loğman" });
  db.app_settings = [{ id: "presets", value: { svc: { Ruqya: [90], Hicama: [45] }, reader: { [L.R2]: [150] }, rsvc: {} } }];
  const s = await L.open(L.AGENT, { db, clock: "2026-12-30T06:00:00Z" });   // across the New Year
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.clock.runFor(2500); await p.click("#fab"); await p.clock.runFor(800); await p.locator("#f-line").waitFor();
    const T = " 050 234 56 78 ", D = "2026-12-30", M = "2026-12-31", N = "2027-01-01", A = L.R1;
    const get = () => p.evaluate(() => ["f-name", "f-date", "f-time", "f-reader", "f-dur"].map((i) => document.getElementById(i).value).join("|")), red = () => p.evaluate(() => !!document.querySelector("#f-lineinfo .bad"));
    const is = async (line, w) => { await p.fill("#f-line", line); await p.clock.runFor(50); const v = await get(); if (v !== w.join("|")) bad.push(line + " → " + v + " (must be " + w.join("|") + ")"); };
    const one = async (line, w) => { await p.fill("#f-line", ""); await is(line, w); if (await red()) bad.push("red: " + line); };
    await one("Aysel" + T + "sabah 14:00 Əli", ["Aysel", M, "14:00", A, 90]);
    await is("Aysel" + T + "sabah 14:00 Əli 2 saat", ["Aysel", M, "14:00", A, 120]); await is("Aysel" + T + "sabah 14:00 Əli", ["Aysel", M, "14:00", A, 90]);
    await is("Aysel" + T + "sabah 14:00 Əli 1 saat", ["Aysel", M, "14:00", A, 60]); await is("Aysel" + T + "sabah 14:00 İlkin", ["Aysel", M, "14:00", L.R2, 150]);
    await is("Aysel" + T + "sabah 14:00 hicama 1 saat", ["Aysel", M, "14:00", "", 60]); await is("Aysel" + T + "sabah 14:00 hicama", ["Aysel", M, "14:00", "", 45]);
    await p.fill("#f-line", ""); await p.selectOption("#f-reader", A); await p.selectOption("#f-dur", "180"); await is("Aysel 1 saat", ["Aysel", D, "", A, 60]); await is("Aysel", ["Aysel", D, "", A, 180]);   // a length picked by hand before comes back
    await p.selectOption("#f-dur", "90"); await is("Aysel 1 saat", ["Aysel", D, "", A, 60]); await p.selectOption("#f-dur", "120"); await is("Aysel", ["Aysel", D, "", A, 120]);   // one picked by hand after it stays
    await p.selectOption("#f-dur", "90");
    await one("Əliyev Loğman" + T + "sabah 12:00 Əli", ["Əliyev Loğman", M, "12:00", A, 90]); await one("Aysel Əli qızı" + T + "sabah 12:00 Loğman", ["Aysel Əli qızı", M, "12:00", R4, 90]);
    await one("Əli müəllim" + T + "sabah 12:00 Loğman", ["Əli müəllim", M, "12:00", R4, 90]); await one("Aysel sabah 12:00 Əli" + T, ["Aysel", M, "12:00", A, 90]); await one("Loğman" + T + "sabah 12:00 Əli", ["Loğman", M, "12:00", A, 90]);
    for (const g of ["Dr. Günel", "Dr Günel", "Dr.Günel", "dr. gunel", "Dr. Günel xanım"]) await one("Aysel" + T + "sabah 12:00 " + g, ["Aysel", M, "12:00", R3, 90]);
    await one("Günel Dr" + T + "sabah 12:00 Əli bəyə", ["Günel Dr", M, "12:00", A, 90]); await one("Leyla xanım" + T + "sabah 12:00 Əli", ["Leyla xanım", M, "12:00", A, 90]);
    for (const g of ["o biri gün", "O biri gün", "birisi gün", "birigünə", "birigün", "cümə gününə"]) await one("Aysel" + T + g + " 12:00 Əli", ["Aysel", N, "12:00", A, 90]);
    await p.fill("#f-line", ""); await is("Aysel" + T + "o birisi gün 12:00 Əli", ["Aysel", D, "12:00", A, 90]); if (!(await red())) bad.push("«o birisi gün» must be shown as not understood");
    await one("Айсель" + T + "завтра 3 часа дня Али", ["Айсель", M, "15:00", A, 90]); await one("Айсель" + T + "завтра в 3 часа дня 2 часа", ["Айсель", M, "15:00", "", 120]); await one("Айсель" + T + "завтра 10 часов утра", ["Айсель", M, "10:00", "", 90]);
    L.check(!bad.length, bad.join(" || ")); L.check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
