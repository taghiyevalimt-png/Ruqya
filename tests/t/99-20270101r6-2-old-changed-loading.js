// 01.01.2027: an old booking changed on another phone while the history (a weak line: seconds) was on its way: the answer was from before the
// change, and it stayed on the screen and in the phone's copy for the whole day.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const now = "2027-02-10T08:00:00+00:00", at = "2026-11-10T08:00:00+00:00", db = L.seed(); Object.assign(db.appts[0], { date: "2027-02-10", created_at: now, updated_at: now });
  const O = Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-11-11", name: "Köhnə Pasiyent", phone: "050 234 56 78", created_at: at, updated_at: at }); db.appts.push(O);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500);
    let n = 0, go; const held = new Promise((r) => { go = r; });
    await s.context.route("**/rpc/ruqya_hist_patients_page*", async (r) => { if (n++) return r.fallback(); const old = JSON.stringify([{ k: "p502345678|kohne pasiyent", name: O.name, phone: O.phone, n: 1, noshow: 0, cancel: 0, last: O.date, first: O.date, lastok: O.date }]); await held; return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: old }); });
    await p.click('#tabs [data-tab="patients"]'); for (let i = 0; i < 50 && !n; i++) await p.waitForTimeout(100); check(n === 1, "the history is on its way");
    Object.assign(O, { name: "Silinmiş", phone: "", updated_at: "2027-02-11T09:00:20+00:00" }); s.ctl.rt("UPDATE", "appts", O, { id: O.id }); await p.waitForTimeout(600); go(); await p.waitForTimeout(3000);
    check(!/Köhnə Pasiyent/.test(await p.textContent("#main")), "the former name is not in the list");
    check(!/Köhnə Pasiyent/.test(await p.evaluate(() => localStorage.getItem("ruqya.hist.v1") || "")), "nor in the phone's copy");
    check(n === 2, "read again once: " + n);
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
