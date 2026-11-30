// 30.11 (bug hunt): the patients' history (visits before the loaded weeks, grouped by the database) was added on top of
// the visits loaded on the phone — also those that are older than the loaded weeks: after going back in the calendar
// (older weeks loaded) or for a booking written lately for an old day, the same visits counted twice («3 dəfə gəlib»
// became «6 dəfə gəlib» and a VIP star appeared). Now a visit older than the history's edge counts only through the
// history.
const { open, check, OWNER, seed, uuid, bakuToday, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString();
  const mk = (name, phone, off, created) => db.appts.push({ id: uuid(), reader_id: R1, date: bakuToday(off), time: "10:00", duration: 60, name, phone, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: created || bakuToday(off) + "T06:00:00Z", updated_at: created || bakuToday(off) + "T06:00:00Z" });
  for (const off of [-120, -100, -80]) mk("Köhnə Xanım", "050 777 88 99", off);
  // written today for a day 70 days ago (it comes with the loaded weeks AND with the history)
  for (const off of [-90, -70]) mk("Gec Yazılan", "055 111 22 99", off, off === -70 ? now : null);
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const row = async (nm) => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
      return p.evaluate((n) => [...document.querySelectorAll("#plist .prow")].filter((r) => r.textContent.indexOf(n) >= 0).map((r) => r.textContent.replace(/\s+/g, " ")).join(""), nm); };
    let k = await row("Köhnə Xanım"), g = await row("Gec Yazılan");
    check(/3 dəfə gəlib/.test(k) && !/VIP/.test(k), "at the start: 3 visits, no VIP: " + k);
    check(/2 dəfə gəlib/.test(g), "a booking written today for an old day counts once: " + g);
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    for (let i = 0; i < 125; i++) await p.click('#top [data-act="shift"][data-n="-1"]').catch(() => {});
    await p.waitForTimeout(3000);
    k = await row("Köhnə Xanım"); g = await row("Gec Yazılan");
    check(/3 dəfə gəlib/.test(k) && !/VIP/.test(k), "after going back 4 months in the calendar: still 3 visits, no VIP: " + k);
    check(/2 dəfə gəlib/.test(g), "and 2 for the other: " + g);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
