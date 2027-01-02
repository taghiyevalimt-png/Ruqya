// 02.01.2027: an old booking of a specialist's own patient deleted while his app is open: the live line sends him only the number of the deleted
// row, his phone is to compare the number of his old bookings — it did so only on coming back to the app (up to 3 hours with the app open).
// (2) An old cancelled booking changed (the phone keeps it among the loaded ones) and then deleted while the line was down: it stayed in «Ləğv olunanlar».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const at = "2026-11-10T08:00:00+00:00", db = L.seed(); db.appts = ["Silinən Pasiyent", "Qalan Pasiyent"].map((name, i) => Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-11-1" + i, name, phone: "050 234 56 7" + i, created_at: at, updated_at: at }));
  const s = await L.open(L.SPEC, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page, A = db.appts[0]; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); for (let i = 0; i < 60 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForFunction(() => document.querySelectorAll("#plist .prow").length === 2, null, { timeout: 20000 });
    const asked = () => s.ctl.log.filter((l) => /appts\?/.test(l) && /date=lt\./.test(l) && !/created_at/.test(l)).length, n0 = asked();
    db.appts = db.appts.slice(1); s.ctl.rt("DELETE", "appts", null, { id: A.id }); for (let i = 0; i < 5; i++) s.ctl.rt("DELETE", "appts", null, { id: L.uuid() });
    for (let i = 0; i < 12; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(300); }
    await p.waitForTimeout(1500); const t = await p.textContent("#plist");
    check(!/Silinən/.test(t) && /Qalan/.test(t), "12 minutes later the deleted patient is gone: " + t.slice(-200));
    const B = db.appts[0]; Object.assign(B, { status: "cancel", updated_at: "2027-02-11T09:20:00+00:00" }); s.ctl.rt("UPDATE", "appts", { ...B }, { id: B.id }); await p.waitForTimeout(600);
    await p.click('#main [data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1000); check(/Qalan/.test(await p.textContent("#plist")), "(2) cancelled: in «Ləğv olunanlar»");
    s.ctl.rtOn = false; s.ctl.rtJoined = false; s.ctl.rtWs.close(); db.appts = []; await p.waitForTimeout(300); s.ctl.rtOn = true;
    for (let i = 0; i < 24; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(300); }
    await p.waitForTimeout(1500); await p.click('#main [data-act="p-sec"][data-id="all"]'); await p.click('#main [data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1500);
    check(!/Qalan/.test(await p.textContent("#plist")), "(2) deleted while the line was down: gone from «Ləğv olunanlar»");
    check(asked() - n0 <= 8, "many deletions in half an hour — not a request for each: " + (asked() - n0)); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
