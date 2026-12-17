// 30.11 (future errors): the patients' history kept for the day (up to 1.5 MB) and the main copy share the phone's small
// storage (about 5 MB on an iPhone). When the main copy did not fit, it was removed — and the history stayed. The main
// copy matters more (a quick start, the data without internet): now the history makes room and the copy is written.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed(), clock: Date.now(), init: [() => {
    // after the first load: «storage full» for the main copy while the kept history is there
    if (sessionStorage.getItem("full")) { const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === "ruqya.cache.v1" && this.getItem("ruqya.hist.v1")) { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; } return set.call(this, k, v); }; }
    sessionStorage.setItem("full", "1"); }, null] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    check(await p.evaluate(() => !!localStorage.getItem("ruqya.hist.v1")), "the history kept for the day");
    // 18.12: the data changes meanwhile — a start whose data equals the copy writes nothing (99-1218-speed)
    s.db.appts[0].name = "Yeni Ad"; s.db.appts[0].updated_at = new Date(Date.now() + 1000).toISOString();
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    await p.clock.fastForward(45e3); await p.waitForTimeout(1500);   // the copy is written when the phone is idle
    const st = await p.evaluate(() => ({ c: !!localStorage.getItem("ruqya.cache.v1"), h: !!localStorage.getItem("ruqya.hist.v1") }));
    check(st.c && !st.h, "no room: the history gave way and the main copy is written: " + JSON.stringify(st));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
