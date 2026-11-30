// 30.11 (found while checking the 15-minute rule of the VIP / «mine» marks): a read thrown away because a reload began
// meanwhile (two reloads at every start) or a failed read left the marks empty until the next allowed read — after the
// 15-minute rule, «Mənim» was empty for 15 minutes. Now a result is kept unless the person changed, and a failed read
// is tried again in a minute.
const { open, check, AGENT, seed, uuid, bakuToday, R1 } = require("../lib");
module.exports = async () => {
  const db = seed();
  for (let i = 0; i < 3; i++) { const d = bakuToday(-120 - i); db.appts.push({ id: uuid(), reader_id: R1, date: d, time: "10:00", duration: 60, name: "Köhnə " + i, phone: "050 444 55 6" + i, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: d + "T06:00:00Z", updated_at: d + "T06:00:00Z" }); }
  const s = await open(AGENT, { db, clock: Date.now() });
  try {
    const p = s.page; let failed = 0;
    // the first read of the marks fails (a server error); later ones go through
    await p.route(/rpc\/ruqya_patient_marks/, async (r) => { if (!failed++) return r.fulfill({ status: 500, contentType: "application/json", body: '{"code":"XX000","message":"boom"}' }); return r.fallback(); });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const mine = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(2000); await p.click('[data-act="p-sec"][data-id="mine"]'); await p.waitForTimeout(1000);
      const m = /Sizin yazdığınız pasiyentlər: (\d+)/.exec(await p.evaluate(() => document.getElementById("main").textContent)); await p.click('[data-act="p-sec"][data-id="all"]'); await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); return m ? +m[1] : 0; };
    check(failed >= 1, "the first read failed");
    // 70 seconds on the calendar (redrawn every minute), then «Mənim»
    await p.clock.fastForward(70e3); await p.waitForTimeout(600);
    check(await mine() === 4, "about a minute after the failure the marks are read again: «Mənim» has the 3 old patients and today's one (reads " + failed + ")");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
