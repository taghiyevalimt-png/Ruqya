// 02.01.2027: a booking older than the loaded weeks changed while this phone was closed, or put on such a day while its line was down: the
// number of the old bookings was all that was compared, and a check asked for within 10 minutes of the last one was dropped for good — the
// patient's visits and 🚫 stayed wrong until the next day (1), for up to 3 hours (2).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const T = (x) => x + "T08:00:00+00:00", db = L.seed(); Object.assign(db.appts[0], { date: "2027-02-11", name: "Köçən Pasiyent", phone: "050 234 56 70", created_at: T("2027-02-10"), updated_at: T("2027-02-10") });
  const mk = (day, name, i, st) => { const o = Object.assign({}, db.appts[0], { id: L.uuid(), date: day, name, phone: "050 234 56 7" + i, status: st || "wait", created_at: T("2026-11-10"), updated_at: T("2026-11-10") }); db.appts.push(o); return o; };
  const A = mk("2026-11-11", "Ləğvli Pasiyent", 1, "cancel"), B = mk("2026-11-12", "Ləğvli Pasiyent", 1); mk("2026-11-13", "Köçən Pasiyent", 0);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page, bad = [], ready = async () => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500); await p.click('#tabs [data-tab="patients"]'); await p.waitForFunction(() => document.querySelectorAll("#plist .prow").length > 1, null, { timeout: 20000 }); await p.waitForTimeout(2500); };
    const card = (n) => p.evaluate((x) => { const e = [...document.querySelectorAll("#plist .prow")].find((c) => c.textContent.includes(x)); return e ? e.textContent : "yoxdur"; }, n);
    await ready(); check(!/🚫/.test(await card("Ləğvli")) && /Köçən/.test(await card("Köçən")), "start: " + await card("Ləğvli"));
    const hist = () => s.ctl.log.filter((l) => /ruqya_hist_patients/.test(l)).length, h0 = hist();
    await p.reload(); await ready(); check(hist() === h0, "nothing changed: the copy of the day serves, nothing is read again");
    // (1) the app is closed; the second old booking is cancelled on another phone, and the patient is a 🚫 one now
    await p.goto("about:blank"); Object.assign(B, { status: "cancel", updated_at: T("2027-02-11").replace("08:", "09:") }); Object.assign(db.appts[0], { updated_at: T("2027-02-11").replace("08:", "10:") });
    await p.goto(s.base); await ready();
    if (!/🚫/.test(await card("Ləğvli")) || !/ləğv edib: 2/.test(await card("Ləğvli"))) bad.push("(1) cancelled while the app was closed: " + await card("Ləğvli"));
    // (2) the line is down for a minute; the coming booking is put on an old day by another phone: three old/done ones in all
    const was = await card("Köçən"); s.ctl.rtOn = false; s.ctl.rtWs.close(); await p.waitForTimeout(300);
    Object.assign(db.appts[0], { date: "2026-11-14", updated_at: new Date(Date.parse("2027-02-11T10:00:20Z")).toISOString() });
    s.ctl.rtOn = true; db.appts = db.appts.slice(); await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(2500);
    for (let i = 0; i < 12; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(350); }
    await p.waitForTimeout(1500); const nw = await card("Köçən");
    if (!/2 dəfə gəlib/.test(nw)) bad.push("(2) put on an old day while the line was down: " + was + " -> " + nw);
    check(!bad.length, bad.join(" ; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
