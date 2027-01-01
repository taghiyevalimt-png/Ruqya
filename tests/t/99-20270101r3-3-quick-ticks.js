// 01.01.2027: «Təsdiq aldı» of two patients in the day's list half a second apart: the second tick was lost without a word. And a phone's clock set back
// (5 minutes) right after a tick left all the ticks dead until it had caught up. A double tap on one tick is still one touch.
const L = require("../lib"); let bad = []; const check = (c, m) => { if (!c) bad.push(m); };
module.exports = async () => {
  bad = []; const day = L.bakuToday(3), db = L.seed(), z = db.appts[0];
  db.appts = [0, 1, 2].map((i) => ({ ...z, id: L.uuid(), created_by: L.AGENT, date: day, duration: 60, name: "Pasiyent" + "ABC"[i], time: 10 + 2 * i + ":00", phone: "050 234 56 7" + i }));
  const s = await L.open(L.AGENT, { db, init: [() => { try { localStorage.setItem("ruqya.view", "list"); } catch (e) {} }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500); await L.goDay(p, day); await p.waitForTimeout(800);
    const c = () => s.db.appts.map((a) => +!!a.confirmed).join(""), saved = async (x) => { for (let i = 0; i < 30 && c() !== x; i++) await p.waitForTimeout(100); };
    // the taps with their own times (by the page's clock), not by how quickly this computer answers
    const tap = (n, x, y) => p.evaluate(([i, X, Y]) => { const b = document.querySelectorAll('#main [data-act="conf"]')[i], r = b.getBoundingClientRect(); b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: X == null ? r.left + 9 : X, clientY: Y == null ? r.top + 9 : Y })); }, [n, x, y]);
    await p.evaluate(() => { const f = Date.now; window.__d = 0; window.__st = null; Date.now = () => (window.__st == null ? f() : window.__st) + window.__d; });
    const fix = () => p.evaluate(() => { window.__st = Date.now() - window.__d; }), add = (ms) => p.evaluate((n) => { window.__d += n; }, ms);
    await fix(); await tap(0); await add(400); await tap(1); await saved("110"); check(c() === "110", "two patients ticked 0.4 s apart: " + c());
    await add(200); await tap(1); await p.waitForTimeout(500); check(c() === "110", "a second touch of the same tick does not take it off: " + c());
    await add(-3e5); await tap(2); await saved("111"); check(c() === "111", "the clock set back 5 minutes: the tick works: " + c());
    L.check(!bad.length, bad.join(" || ")); L.check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
