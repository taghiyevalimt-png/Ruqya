// 22.12 (owner's decision): the arrow under «Ləğv» of the running week compares the same number of days (Saturday … today) on both
// sides; it compared the whole week (days ahead too) with the cut week before. The number on the tile does not change.
const { open, check, OWNER, AGENT, R1, seed, uuid } = require("../lib");
const run = async (dates, lang, tab, f) => {
  const db = seed(); db.appts.length = 0;
  dates.forEach((date, i) => db.appts.push({ id: uuid(), reader_id: R1, date, time: "1" + (i % 8) + ":00", duration: 30, name: "P" + i, phone: "050 111 22 3" + i, price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T08:00:00Z" }));
  const s = await open(OWNER, { db, clock: "2026-12-22T10:00:00Z", lang });   // Tuesday; the week is 19–25 December
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="' + tab + '"]'); await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const t = document.querySelectorAll("#main .pertot > div")[2]; return { n: t.querySelector("b").textContent, t: t.innerText.replace(/\s+/g, " "), note: document.querySelector(".cmpnote").innerText, wide: document.documentElement.scrollWidth > innerWidth }; });
    f(r); check(!r.wide && !s.errors.length, "fits, no errors: " + s.errors.join());
  } finally { await s.close(); }
};
module.exports = async () => {
  await run(["2026-12-17", "2026-12-24"], "az", "cweek", (r) => { check(r.n === "1", "the tile still counts the whole week: " + r.n); check(!/↑/.test(r.t), "the same Thursday in both weeks is no rise: " + r.t); check(/bugünə qədərki ləğvləri \(0\)/.test(r.note), "explained: " + r.note); });
  await run(["2026-12-13", "2026-12-20", "2026-12-21"], "az", "cweek", (r) => { check(r.n === "2" && /↑\s*\+?1/.test(r.t), "a real rise is shown: " + r.t); check(!/bugünə qədərki/.test(r.note), "no extra line without cancellations ahead: " + r.note); });
  await run(["2026-12-24"], "ru", "cweek", (r) => check(/Стрелка у «Отмена»/.test(r.note) && !/[əğ]/.test(r.note), "Russian: " + r.note));
  await run(["2026-11-08", "2026-12-06", "2026-12-28"], "az", "cmonth", (r) => check(r.n === "2" && !/↑/.test(r.t), "the month too: " + r.t));
};
