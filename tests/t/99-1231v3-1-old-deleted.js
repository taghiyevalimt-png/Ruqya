// 31.12: bookings older than the loaded weeks deleted (in the database, or on another phone): the live line sends only the number
// of a deleted row, and such a booking is not on the phone — the list of patients went on showing the deleted patient and his visits
// until the next day: with the app open (1), back in the app after the phone slept (2), started again from the copy of the day (3).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); Object.assign(db.appts[0], { date: "2027-02-10", created_at: "2027-02-10T08:00:00+00:00", updated_at: "2027-02-10T08:00:00+00:00" });
  const at = "2026-11-10T08:00:00+00:00", mk = (n, i) => { const o = Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-11-1" + i, name: n, phone: "050 234 56 7" + i, created_at: at, updated_at: at }); db.appts.push(o); return o; };
  const A = mk("Birinci Silinən", 1), B = mk("İkinci Silinən", 2), C = mk("Üçüncü Silinən", 3); mk("Qalan Pasiyent", 4);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page, bad = []; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    const main = () => p.textContent("#main"), del = (x) => { db.appts = db.appts.filter((a) => a !== x); };
    check(/Birinci Silinən/.test(await main()) && /Üçüncü Silinən/.test(await main()), "the old patients are in the list");
    del(A); s.ctl.rt("DELETE", "appts", null, { id: A.id }); await p.waitForTimeout(2500);
    if (/Birinci Silinən/.test(await main())) bad.push("(1) deleted while the app is open");
    const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    await hide(true); del(B); await p.clock.fastForward(1200000); await hide(false); await p.waitForTimeout(4000);
    if (/İkinci Silinən/.test(await main())) bad.push("(2) deleted while the phone slept");
    del(C); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(4000);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(3000);
    if (/Üçüncü Silinən/.test(await main())) bad.push("(3) deleted while the app was closed");
    check(!bad.length, "still in the list: " + bad.join("; "));
    check(/Qalan Pasiyent/.test(await main()), "the other old patient stays");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
