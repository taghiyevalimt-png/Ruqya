// 31.12: an old cancelled booking deleted here («Ləğv olunanlar» → «Tamamilə sil»): the patient kept 🚫 and the deleted cancellation in his
// numbers on this phone (they come from the kept two-year history, which was not read again).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), mk = (d) => ({ id: L.uuid(), reader_id: L.R1, date: d, time: "10:00", duration: 60, name: "Ləğvçi", phone: "050 777 66 55", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: d + "T06:00:00+00:00", updated_at: d + "T06:00:00+00:00" });
  db.appts = [mk("2026-11-05"), mk("2026-11-06")];
  const s = await L.open(L.OWNER, { db, clock: "2027-01-05T08:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
    const signs = () => p.locator("#plist .cxs").count(), sec = async (id) => { await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForTimeout(1200); };
    const all = await p.getAttribute('[data-act="p-sec"][aria-pressed="true"]', "data-id"); check(await signs() === 1, "two cancellations: the sign stands");
    await sec("cancel"); await p.click("#plist >> text=Ləğvçi"); await p.waitForSelector('#sheet [data-act="del-appt"]');
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(800); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(6500);
    check(s.db.appts.length === 1, "deleted in the database: " + s.db.appts.length);
    await sec(all); check(await signs() === 0, "one cancellation left: no sign");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
