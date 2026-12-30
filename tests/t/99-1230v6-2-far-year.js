// 30.12 (dates without a year): a break whose last day is in the January after the next one («05.01.2028») read «5 yanvar tarixinədək» in
// Ayarlar and on its card, exactly like one that ends this January. Near days stay as they were, without a year.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), b = (o) => Object.assign({ id: L.uuid(), title: "Fasilə", start_time: "13:00", end_time: "14:00", reader_id: null, days: null, date_from: "2026-12-01", date_to: null, skip: null, mday: null }, o);
  db.breaks = [b({ title: "Uzaq", date_to: "2029-01-05" }), b({ title: "Yaxın", start_time: "15:00", end_time: "15:30", date_to: "2028-01-05" }), b({ title: "Bayram", start_time: "17:00", end_time: "17:30", date_from: "2029-01-01", date_to: "2029-01-01" })];
  const s = await L.open(L.OWNER, { db, clock: "2027-12-31T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000); const run = (t) => p.clock.runFor(t), txt = (q) => p.evaluate((q) => document.querySelector(q).textContent.replace(/\s+/g, " "), q);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    await p.click('#tabs [data-tab="readers"]'); await run(500); await p.click('[data-act="set-sec"][data-id="breaks"]'); await run(700);
    const m = await txt("#main");
    check(/5 yanvar 2029 tarixinədək/.test(m), "a break until January 2029 says so: " + m);
    check(/5 yanvar tarixinədək/.test(m), "one until this January without the year: " + m);
    check(/Bazar ertəsi, 1 yanvar 2029/.test(m), "a day off in January 2029 with its year: " + m);
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
