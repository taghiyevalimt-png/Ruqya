// 09.12 (owner's video «приложение затормаживает»: Pasiyentlər → «Ləğv olunanlar», the list jumped back and went blank
// for a moment while it was being scrolled, the row of sections slid sideways): a change made on another phone used to
// rebuild the whole screen under the finger. Now (1) only what differs is changed — the list, the row of sections and
// the rows that did not change stay the very same elements, the scroll stays; (2) while a finger is on the screen or
// the list is still gliding, the change waits and is drawn the moment the list stops.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(); db.appts = [];
  const day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (let i = 0; i < 160; i++) db.appts.push({ id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, date: day(-(i % 40)), time: String(9 + i % 9).padStart(2, "0") + ":00", duration: 60, name: "Pasiyent " + i, phone: "050 " + String(100 + i) + " 22 " + String(10 + i % 80), price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: day(-(i % 40) - 2) + "T08:00:00Z", updated_at: day(-(i % 40) - 2) + "T08:00:00Z" });
  const s = await L.open(L.OWNER, { db, rt: true, touch: true, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    for (let i = 0; i < 100 && !s.ctl.rtJoined; i++) await p.waitForTimeout(100);
    check(s.ctl.rtJoined, "the live line was joined");
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('#main .prow[role="group"] [data-id="cancel"]').click()); await p.waitForTimeout(800);
    const mark = () => p.evaluate(() => { const m = document.getElementById("main"), cards = m.querySelectorAll("#plist .card.compact"); m.scrollTop = 2400;
      document.querySelector('#main .prow[role="group"]').__mark = 1; cards[5].__mark = 1; cards[30].__mark = 1; return { n: cards.length, y: m.scrollTop }; });
    const look = () => p.evaluate(() => { const m = document.getElementById("main"), cards = m.querySelectorAll("#plist .card.compact");
      return { y: m.scrollTop, prow: !!(document.querySelector('#main .prow[role="group"]') || {}).__mark, c5: !!cards[5].__mark, c30: !!cards[30].__mark, txt: m.textContent }; });
    const m0 = await mark(); check(m0.n >= 60 && m0.y > 2000, "a long list, scrolled down: " + JSON.stringify(m0));
    const pick = s.db.appts.find((a) => a.name === "Pasiyent 7");
    // (1) a change from another phone: only that card changes
    s.db.appts.find((a) => a.id === pick.id).name = "Pasiyent Yeddi"; s.ctl.rt("UPDATE", "appts", Object.assign({}, s.db.appts.find((a) => a.id === pick.id)), { id: pick.id });
    await p.waitForTimeout(1200);
    const a1 = await look();
    check(/Pasiyent Yeddi/.test(a1.txt), "the change from another phone is shown");
    check(a1.prow && a1.c5 && a1.c30, "the row of sections and the other cards stay the same elements (no rebuild): " + JSON.stringify([a1.prow, a1.c5, a1.c30]));
    check(Math.abs(a1.y - m0.y) <= 2, "the list stays where it was scrolled to: " + m0.y + " → " + a1.y);
    // (2) a finger on the screen: the change waits until it is lifted
    await p.evaluate(() => document.body.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [], changedTouches: [] })));
    s.db.appts.find((a) => a.id === pick.id).name = "Pasiyent Sekkiz"; s.ctl.rt("UPDATE", "appts", Object.assign({}, s.db.appts.find((a) => a.id === pick.id)), { id: pick.id });
    await p.waitForTimeout(1200);
    check(!/Pasiyent Sekkiz/.test((await look()).txt), "while the finger is on the screen, the list is not redrawn under it");
    await p.evaluate(() => document.body.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [] }))); await p.waitForTimeout(1300);
    const a2 = await look();
    check(/Pasiyent Sekkiz/.test(a2.txt) && a2.prow && a2.c30, "lifted: the change is drawn at once, the rest kept: " + JSON.stringify([a2.prow, a2.c30]));
    // (3) a tap (no scroll) holds nothing back: a change right after it is drawn at once
    await p.evaluate(() => { document.body.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [], changedTouches: [] })); document.body.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [] })); });
    s.db.appts.find((a) => a.id === pick.id).name = "Pasiyent Doqquz"; s.ctl.rt("UPDATE", "appts", Object.assign({}, s.db.appts.find((a) => a.id === pick.id)), { id: pick.id });
    await p.waitForTimeout(450);
    check(/Pasiyent Doqquz/.test((await look()).txt), "after a tap, a change from another phone is not held back");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
