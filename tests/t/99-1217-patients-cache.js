// 17.12 (3) (P-08, speed): the patients (2 years of visits grouped) and the VIP counts are kept between drawings while the
// data stays the same (they were worked out again at every drawing — each letter typed in the search). Guard: a change,
// and a change the server refused and that was taken back, are both seen in the list at once.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT);
  try {
    const p = s.page; p.setDefaultTimeout(6000);
    await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.waitForTimeout(3200);
    const row = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500); return p.textContent("#plist"); };
    check(/Test Pasiyent/.test(await row()) && !/ləğv edib:/.test(await p.textContent("#plist")), "the patient, nothing cancelled");
    for (const ch of "Tes") { await p.type("#q", ch); await p.waitForTimeout(150); }
    check(/Test Pasiyent/.test(await p.textContent("#plist")), "search while typing finds the patient");
    await p.fill("#q", ""); await p.waitForTimeout(300);
    // the server refuses the cancel: taken back on the phone — the list must not keep the cancel
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400);
    s.ctl.failWrite = "net";
    await p.click('#main [data-act="cancel-appt"]'); await p.waitForTimeout(700);
    await p.click('#main [data-act="cancel-appt"]'); await p.waitForTimeout(1500);
    s.ctl.failWrite = null;
    check(s.db.appts[0].status === "wait", "the server kept the booking");
    check(!/ləğv edib:/.test(await row()), "a refused cancel taken back is not counted in the patients list");
    // a real cancel: counted at once
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500);
    await p.click('#main [data-act="cancel-appt"]'); await p.waitForTimeout(700);
    await p.click('#main [data-act="cancel-appt"]'); await p.waitForTimeout(1200);
    check(s.db.appts[0].status === "cancel", "cancelled on the server");
    check(/ləğv edib: 1/.test(await row()), "the cancel shows in the patients list at once");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
