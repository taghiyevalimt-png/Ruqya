// 22.12 (🚫): a deleted booking leaves the screen at once but goes to the server 5 s later («Geri al»). The marks read in those 5 s
// (in «Pasiyentlər» every 2 minutes) still count it, while the list of what was known here (marksC) is without it: the deleted
// «Ləğv» stayed in the patient's number and 🚫 / «Diqqət! …» stood on a patient with one cancelled booking.
const L = require("../lib"), { check, bakuToday, uuid } = L;
const now = new Date().toISOString(), row = (o) => Object.assign({ id: uuid(), reader_id: L.R1, date: bakuToday(1), time: "10:00", duration: 60, name: "Test Pasiyent", phone: "050 111 22 33", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: now, updated_at: now }, o);
module.exports = async () => {
  const db = L.seed(), del = row({ date: bakuToday(-3), status: "cancel" });
  db.appts = [row({}), del, row({ date: bakuToday(-150), status: "cancel", created_at: bakuToday(-160) + "T05:00:00Z" })];
  const s = await L.open(L.OWNER, { db, init: [() => { const D = Date, now0 = D.now.bind(D); window.__sh = 0; D.now = () => now0() + window.__sh; }] }), p = s.page; p.setDefaultTimeout(6000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const sign = () => p.evaluate(() => /🚫/.test(document.querySelector("#plist .prow b").textContent)), marks = () => (s.ctl.rpc || []).filter((f) => f === "ruqya_patient_marks").length;
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1500);
    const n0 = marks();
    await p.locator('#plist [data-act="view-appt"][data-id="' + del.id + '"]').click(); await p.waitForTimeout(600);
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700);
    await p.evaluate(() => { window.__sh = 130000; });   // two minutes later: the marks are due with the redraw of this very tap
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(1200);
    check(db.appts.some((a) => a.id === del.id) && marks() > n0, "the test: the marks are read while the delete waits");
    await p.waitForTimeout(5500); check(!db.appts.some((a) => a.id === del.id), "the test: the delete was sent");
    await p.click('[data-act="p-sec"][data-id="all"]'); await p.waitForTimeout(700);
    check(!(await sign()), "one cancelled booking is left, the sign 🚫 still stands");
    check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
