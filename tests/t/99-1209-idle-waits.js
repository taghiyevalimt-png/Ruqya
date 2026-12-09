// 09.12 (owner's video «опять тормозит», the day's list scrolled on an iPhone): the work done «while idle» — the next
// days and tabs drawn ahead, the copy of the data — ran on a 60 ms timer on an iPhone (no idle callback) and so in the
// middle of a scroll: a quarter-second stop. Now it waits while a finger is on the screen or the list glides, and runs
// once the finger is lifted. Played as Safari (no requestIdleCallback), the CPU slowed ×4: no long task while held.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(), now = new Date().toISOString();
  for (let i = 0; i < 40; i++) for (const d of [-1, 0, 1]) { const dd = new Date(t + "T12:00:00Z"); dd.setUTCDate(dd.getUTCDate() + d);
    db.appts.push({ id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, date: dd.toISOString().slice(0, 10), time: String(9 + (i % 12)).padStart(2, "0") + ":" + (i % 2 ? "30" : "00"), duration: 30, name: "Pasiyent " + i, phone: "050 111 22 " + String(10 + i), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: i % 3 === 0, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now }); }
  const s = await L.open(L.OWNER, { db, touch: true, viewport: { width: 390, height: 844 }, init: [() => { localStorage.setItem("ruqya.view", "list"); window.requestIdleCallback = undefined; }, 0] });
  try {
    const p = s.page, cdp = await p.context().newCDPSession(p);
    const tch = (k) => p.evaluate((k) => document.body.dispatchEvent(new TouchEvent(k, { bubbles: true, touches: [], changedTouches: [] })), k);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    await tch("touchstart");   // the finger goes down at once and stays
    // the days ahead are drawn by putting them into the screen for a moment: every such drawing changes #main
    await p.evaluate(() => { window.__mu = 0; new MutationObserver((l) => { window.__mu += l.length; }).observe(document.getElementById("main"), { childList: true, subtree: true }); });
    await p.waitForTimeout(800);   // the first drawing settles
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await p.evaluate(() => { window.__mu = 0; });
    await p.waitForTimeout(4500);
    const held = await p.evaluate(() => window.__mu);
    check(held === 0, "while the finger is on the screen nothing is drawn in the background: " + held + " changes");
    await tch("touchend"); await p.evaluate(() => { window.__mu = 0; });
    await p.waitForTimeout(5000);
    const after = await p.evaluate(() => window.__mu);
    check(after > 0, "lifted: the days ahead are drawn then (the work only waited): " + after + " changes");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
