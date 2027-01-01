// 01.01.2027: the line on top of a booking («2 seans · son: …»): a last visit older than the loaded weeks (from 1 January all of the first
// weeks of November) was counted, but its day was not shown. Now with its day, and the year when it is about a year ago.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), b = db.appts[0], clock = "2027-01-01T06:00:00Z"; db.appts = [];
  const mk = (date, name, phone, time) => db.appts.push(Object.assign({}, b, { id: L.uuid(), date, time, name, phone, status: "wait", follow: 0, duration: 30, created_at: "2025-06-01T08:00:00Z", updated_at: "2025-06-01T08:00:00Z" }));
  mk("2026-11-10", "Bir Pasiyent", "050 234 56 11", "10:00"); mk("2026-11-03", "Bir Pasiyent", "050 234 56 11", "10:00"); mk("2027-01-01", "Bir Pasiyent", "050 234 56 11", "15:00");
  mk("2025-12-20", "Iki Pasiyent", "050 234 56 12", "10:00"); mk("2027-01-01", "Iki Pasiyent", "050 234 56 12", "16:00"); mk("2027-01-01", "Yeni Pasiyent", "050 234 56 13", "17:00");
  const s = await L.open(L.OWNER, { db, clock });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(800);
    await p.click('[data-act="view"][data-id="list"]');
    const g = async (name) => { await p.locator('#main [data-act="view-appt"]', { hasText: name }).click(); await p.waitForFunction((n) => /\d/.test((document.querySelector("#sheet .pglance") || {}).textContent || "") && document.querySelector("#sheet h2").textContent.indexOf(n) >= 0, name); await p.waitForTimeout(700);
      const t = await p.textContent("#sheet .pglance"); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400); return t; };
    const a = await g("Bir Pasiyent"), c = await g("Iki Pasiyent"), n = await g("Yeni Pasiyent");
    check(/2 seans/.test(a) && /son: 10 noyabr(?! 2)/.test(a), "the old last visit has its day: " + a);
    check(/1 seans/.test(c) && /son: 20 dekabr 2025/.test(c), "more than a year ago: with the year: " + c);
    check(/0 seans/.test(n) && !/son:/.test(n), "a first booking has none: " + n); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
