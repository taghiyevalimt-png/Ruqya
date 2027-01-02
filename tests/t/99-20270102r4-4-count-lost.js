// 02.01.2027: the list of old patients came, but the small answer with the number of old bookings was lost on a weak line: nothing was ever
// compared again — an old booking deleted while the line was down stayed in the patient's visits for as long as the app was open.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const at = "2026-11-10T08:00:00+00:00", db = L.seed(); db.appts = ["Silinən Pasiyent", "Qalan Pasiyent"].map((name, i) => Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-11-1" + i, name, phone: "050 234 56 7" + i, created_at: at, updated_at: at }));
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page; let lost = 0; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    await s.context.route(/\/rest\/v1\/appts\?.*date=lt\./, (r) => { if (/select=\*/.test(r.request().url()) || lost) return r.fallback(); lost++; return r.abort("connectionreset"); });
    await p.click('#tabs [data-tab="patients"]'); await p.waitForFunction(() => document.querySelectorAll("#plist .prow").length === 2, null, { timeout: 20000 }); check(lost === 1, "the number was lost once");
    db.appts = db.appts.slice(1);
    for (let i = 0; i < 24; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(250); }
    await p.waitForTimeout(1500); const t = await p.textContent("#plist");
    check(!/Silinən/.test(t) && /Qalan/.test(t), "the deleted patient is gone: " + t.slice(-200)); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
