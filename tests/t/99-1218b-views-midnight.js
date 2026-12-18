// 18.12 (round 5, views + midnight): the page clock is pinned and runs across 23:59 → 00:01 Baku.
// While the app is hidden (phone asleep, another app in front) the minute tick still turns the day but draws nothing;
// on coming back the screen stayed on yesterday (the list view, the statistics «Bu gün», a reserve that had run out)
// until something else changed, and the red now-line stood where it was when the phone went to sleep.
const L = require("../lib");
const { check } = L;
async function hide(p, h) {
  await p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, h);
}
const label = (p) => p.evaluate(() => { const l = document.querySelector("#top .daynav .label"); return l ? l.getAttribute("data-d") : null; });
module.exports = async () => {
  // 23:50 Baku on 17.12.2026, the list view chosen earlier on this phone
  const s = await L.open(L.OWNER, { db: L.seed(), clock: "2026-12-17T19:50:00Z", init: [() => { try { localStorage.setItem("ruqya.view", "list"); } catch (e) {} window.__w = []; window.RuqyaApp = { setWidgetData: (j) => window.__w.push(j), version: () => 99 }; }, null] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    check((await label(p)) === "2026-12-17", "starts on 17.12: " + (await label(p)));
    const w = await p.evaluate(() => window.__w.slice(-1)[0]);
    check(w && JSON.parse(w).d, "widget data handed over: " + String(w).slice(0, 80));
    // 1. list view, hidden across midnight (the minute ticks run while hidden): on coming back the screen shows the new day at once
    await hide(p, true);
    await p.clock.runFor(12 * 60000); await p.waitForTimeout(100);   // 00:02 on 18.12
    await hide(p, false); await p.waitForTimeout(150);
    check((await label(p)) === "2026-12-18", "back after midnight (list view): the screen shows 18.12 at once: " + (await label(p)));
    // 3. the grid's now-line is put right at once after a long sleep (not a minute later)
    await p.click('#top [data-act="view"][data-id="grid"]'); await p.waitForTimeout(200);
    await p.clock.fastForward(9 * 3600000); await p.waitForTimeout(200);   // ~09:02
    await hide(p, true);
    // a frozen phone: the clock moves on but no timer runs (Android freezes a background app, iOS a home-screen page)
    await p.clock.setSystemTime(await p.evaluate(() => Date.now() + 2 * 3600000)); await p.waitForTimeout(100);   // ~11:02
    // the line as it stood when the phone went to sleep (here the test browser drew it meanwhile — a frozen phone does not)
    await p.evaluate(() => { for (const n of document.querySelectorAll("#cal .nowline")) n.style.top = "1px"; });
    await hide(p, false); await p.waitForTimeout(150);
    const after = await p.evaluate(() => [...document.querySelectorAll("#cal .nowline")].map((n) => parseFloat(n.style.top)));
    check(after.length && after.every((y) => y > 100), "now-line put at 11:02 at once on coming back: " + after);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // 4. the widget data never grows past what the Android side takes (400 000 characters, longer is dropped silently):
  //    a busy centre with two years loaded back and two years booked ahead — the oldest months go first, then the
  //    farthest ahead; the days from a week back to two months ahead stay whole
  const db = L.seed(), now = "2026-12-01T08:00:00Z"; db.appts = [];
  const t0 = Date.UTC(2024, 11, 20), t1 = Date.UTC(2028, 11, 31);
  for (let t = t0, i = 0; t <= t1; t += 864e5) {
    const day = new Date(t).toISOString().slice(0, 10);
    for (let j = 0; j < 7; j++, i++) db.appts.push({ id: L.uuid(), reader_id: j % 2 ? L.R1 : L.R2, date: day, time: String(9 + j * 2).padStart(2, "0") + ":00", duration: 60, name: "Pasiyentəşğüçöı Uzunadlı " + i, phone: "050" + String(1000000 + i), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: now, updated_at: now });
  }
  const s2 = await L.open(L.OWNER, { db, clock: "2026-12-17T08:00:00Z", init: [() => { window.__w = []; window.RuqyaApp = { setWidgetData: (j) => window.__w.push(j), version: () => 99 }; }, null] });
  try {
    const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 });
    await p.evaluate(() => window.ruqyaOpen("2024-12-23", false));   // going back loads the old days
    let w = null, n0 = -1;
    for (let i = 0; i < 40; i++) { await p.waitForTimeout(1000); const n = await p.evaluate(() => window.__w.length); if (n === n0 && n > 1) break; n0 = n; }
    w = await p.evaluate(() => window.__w.slice(-1)[0] || null);
    const loaded = await p.evaluate(() => window.__w.length);
    check(w, "widget data handed over (" + loaded + ")");
    const o = JSON.parse(w), ks = Object.keys(o.d).sort();
    check(w.length <= 400000, "widget data fits the Android limit: " + w.length);
    check(o.d["2026-12-17"] && o.d["2026-12-17"].length === 7 && o.d["2027-02-15"] && o.d["2027-02-15"].length === 7 && o.d["2026-12-11"], "today, two months ahead and a week back stay whole");
    check(o.d["2027-01-05"] && o.d["2026-11-20"], "the current and next months are there");
    check(ks[0] >= o.f && o.f > "2024-12-20", "the oldest months went first, «f» follows: f=" + o.f + " first=" + ks[0] + " last=" + ks[ks.length - 1]);
    check(!s2.errors.length, "no page errors: " + s2.errors.join(" | "));
  } finally { await s2.close(); }
};
