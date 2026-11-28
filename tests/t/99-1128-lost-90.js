// Owner 28.11: «В qayıtmayanlar должны быть пациенты, которых не было больше 90 дней. Только эти.»
// «Pasiyentlər → Qayıtmayanlar»: the last visit that took place was MORE than 90 days ago and nothing is booked since
// (was: 14–90 days). Such visits come grouped from the database (older than the loaded weeks) — checked with the
// «lastok» column and, on a database without it, from the group's last day.
const { open, check, OWNER, seed, R1, bakuToday, uuid } = require("../lib");
module.exports = async () => {
  const mk = () => { const db = seed(), b = db.appts[0];
    const add = (off, name, phone, o) => { const at = new Date(Date.now() + Math.min(0, off) * 864e5).toISOString(); db.appts.push(Object.assign({}, b, { id: uuid(), reader_id: R1, date: bakuToday(off), time: "10:00", name, phone, created_at: at, updated_at: at }, o || {})); };   // written on the day of the visit
    db.appts = [];
    add(-120, "Yüz İyirmi", "0501230001");                                   // in
    add(-91, "Doxsan Bir", "0501230002");                                    // in: more than 90 days
    add(-400, "Dörd Yüz", "0501230003");                                     // in: an old patient, still within the two years
    add(-90, "Düz Doxsan", "0501230004");                                    // not: exactly 90
    add(-80, "Səksən", "0501230005");                                        // not (was in before)
    add(-20, "İyirmi", "0501230006");                                        // not (was in before)
    add(-120, "Gələcəyi Var", "0501230007"); add(3, "Gələcəyi Var", "0501230007");   // not: booked ahead
    add(-120, "Sonra Gəlib", "0501230008"); add(-30, "Sonra Gəlib", "0501230008");   // not: came again 30 days ago
    add(-120, "Ləğv Edən", "0501230009", { status: "cancel" });              // not: never came
    return db };
  for (const noLastOk of [false, true]) {
    for (const lang of ["", "ru"]) {
      const s = await open(OWNER, { db: mk(), lang });
      try {
        const p = s.page; s.ctl.noLastOk = noLastOk;
        await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
        await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(300);
        await p.click('[data-act="p-sec"][data-id="lost"]'); await p.waitForTimeout(1500);
        const names = await p.$$eval("#plist .card .who b", (xs) => xs.map((x) => x.textContent.trim())), tag = (noLastOk ? "older database, " : "") + (lang || "az") + ": ";
        check(JSON.stringify(names) === JSON.stringify(["Doxsan Bir", "Yüz İyirmi", "Dörd Yüz"]), tag + "only those who have not come for more than 90 days, the most recent first: " + JSON.stringify(names));
        const head = await p.textContent("#plist .hint");
        check(lang ? /больше 90 дней/.test(head) && /3/.test(head) : /3 pasiyent 90 gündən çoxdur gəlmir/.test(head), tag + "the line on top says «more than 90 days»: " + head);
        check(!/14–90/.test(await p.textContent("#plist")), tag + "no «14–90» left");
        check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
      } finally { await s.close(); }
    }
  }
};
