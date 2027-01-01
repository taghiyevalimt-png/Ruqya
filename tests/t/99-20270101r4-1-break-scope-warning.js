// 01.01.2027: a repeating break changed on the calendar: «Bu vaxta artıq N qəbul yazılıb» was counted for the whole series before «only this day / following /
// all» was asked: one day changed → a warning about other weeks; «all» tapped on a later day → silence about a nearer booking; a left-out day was counted.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), A = db.readers[0];
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-01-06T06:00:00Z", init: [() => { localStorage.setItem("ruqya.view", "grid"); }] }), p = s.page; p.setDefaultTimeout(15000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.clock.runFor(3000);
    const err = () => p.evaluate(() => { const e = document.getElementById("b-err"); return e && !e.hidden ? e.textContent : ""; });
    // a daily 13:00 break, a booking on «day»; the break of «occ» is moved to «to»
    const go = async (day, occ, to, skip) => {
      for (const o of db.breaks.splice(0)) s.ctl.rt("DELETE", "breaks", null, { id: o.id }); for (const o of db.appts.splice(0)) s.ctl.rt("DELETE", "appts", null, { id: o.id });
      const b = { id: L.uuid(), title: "Namaz", start_time: "13:00", end_time: "14:00", reader_id: A.id, days: null, date_from: "2026-11-01", date_to: null, skip, mday: null, created_at: "2026-11-01T00:00:00Z" };
      const a = { id: L.uuid(), reader_id: A.id, date: day, time: to, duration: 60, name: "Test", phone: "050 211 22 33", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Masaj", confirmed: false, place: "ofis", follow: 0, hold_until: null, created_by: L.OWNER, created_at: "2027-01-05T00:00:00Z", updated_at: "2027-01-05T00:00:00Z" };
      db.breaks.push(b); db.appts.push(a); s.ctl.rt("INSERT", "breaks", b); s.ctl.rt("INSERT", "appts", a); await p.clock.runFor(900);
      await p.evaluate((d) => window.ruqyaOpen(d), occ); await p.clock.runFor(900);
      await p.locator("#cal .brk").first().click(); await p.clock.runFor(900); await p.click('#sheet [data-act="brk-edit"]'); await p.clock.runFor(900);
      await p.fill("#b-start", to); await p.fill("#b-end", String(+to.slice(0, 2) + 1) + ":00"); await p.fill("#b-title", "Nahar"); await p.click('#sheet [data-act="save-break"]'); await p.clock.runFor(700); };
    const pick = async (id) => { await p.click('#sheet [data-act="brk-scope"][data-id="' + id + '"]'); await p.clock.runFor(900); await p.waitForTimeout(150); await p.clock.runFor(900); };
    await go("2027-01-20", "2027-01-07", "15:00", null);
    check(await err() === "", "one day is changed — no word of another week: " + await err()); await pick("one");
    check(db.breaks.length === 2 && db.breaks.some((b) => b.start_time === "15:00" && b.date_to === "2027-01-07"), "the one day is saved at once: " + JSON.stringify(db.breaks));
    await go("2027-01-07", "2027-01-07", "15:00", null); await pick("one"); check(/artıq 1 qəbul/.test(await err()), "a booking of that very day is still said"); await pick("one"); check(db.breaks.length === 2, "the second tap saves");
    await go("2027-01-08", "2027-01-13", "15:00", null); await pick("all");
    check(/artıq 1 qəbul/.test(await err()) && db.breaks[0].start_time === "13:00", "«all» from a later day: the nearer booking is said: " + await err()); await pick("all"); check(db.breaks[0].start_time === "15:00", "the second tap saves all");
    await go("2027-01-08", "2027-01-07", "13:00", ["2027-01-08"]);
    check(await err() === "", "a day left out of the break is not under it: " + await err()); await pick("all"); check(db.breaks.length === 1 && db.breaks[0].title === "Nahar", "saved: " + JSON.stringify(db.breaks) + await err());
    check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
