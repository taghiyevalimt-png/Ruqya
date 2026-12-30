// 30.12: a booking's or a patient's window left open over midnight kept its old WhatsApp text: «Təsdiq» asked the patient to come
// «sabah 31 dekabr» when the 31st had already begun.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], mk = (n, d, h) => Object.assign({}, a, { id: L.uuid(), reader_id: L.R1, name: n, phone: "050 234 56 78", date: d, time: h, duration: 60, status: "wait", created_by: L.OWNER, created_at: "2026-12-28T08:00:00Z", updated_at: "2026-12-28T08:00:00Z" });
  db.appts = [mk("Sabahkı Pasiyent", "2026-12-31", "15:00")];
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-30T19:57:00Z" });   // 23:57 in Baku
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    const msg = () => p.evaluate(() => [].map.call(document.querySelectorAll('#sheet a[href*="wa.me"]'), (x) => decodeURIComponent(x.href)).filter((x) => /31 dekabr/.test(x)).join("\n"));
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="conf"]'); await p.locator('#plist [data-act="view-appt"]').first().click(); await p.locator("#sheet .detail").waitFor();
    check(/sabah 31 dekabr/.test(await msg()), "before midnight: «sabah»: " + (await msg()));
    await p.clock.runFor(300000); await p.waitForTimeout(500);
    check(/bugün 31 dekabr/.test(await msg()), "after midnight the open booking's message says «bugün»: " + (await msg()));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
