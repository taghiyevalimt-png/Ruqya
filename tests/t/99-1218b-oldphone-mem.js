// 18.12 (c3, oldest phones: memory and storage). Old WebViews and iPhones give the whole site 5 MB of storage (about
// 2.5 million letters), the sign-in included. The offline copy of a big centre (6 000 bookings) took 2.4 million letters
// — at the limit — and a copy that did not fit was removed altogether (no instant start, nothing offline).
//  1. the copy is shorter: no drawing fields («_lane»), usual values left out, ids of specialists/writers as numbers;
//     a start from the copy without internet draws the very same calendar;
//  2. a copy that does not fit keeps the last week and the days ahead (marked «cf») instead of nothing;
//  3. a delete waiting for «Geri al» is written even when the storage is full (the copy gives way);
//  4. a weak phone (LITE) keeps fewer pictures of days in memory.
const L = require("../lib");
const { check } = L;
const CK = "ruqya.cache.v1", CLOCK = "2026-12-17T07:00:00Z", D = "2026-12-17";
const UA_OLD = "Mozilla/5.0 (Linux; Android 6.0; SM-J500H Build/MMB29M; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/60.0.3112.116 Mobile Safari/537.36";
function addD(d, n) { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function bigDb(n) {
  const db = L.seed(); db.appts = [];
  for (let i = 0; i < n; i++) { const ds = addD(D, -35 + (i % 40)), h = 9 + (i % 10);
    db.appts.push({ id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, date: ds, time: (h < 10 ? "0" : "") + h + ":" + (i % 3 ? "00" : "30"), duration: [60, 90, 120][i % 3], name: "Pasiyent Əliyeva " + (i % 300), phone: "+99450" + (1000000 + (i % 300)), price: i % 4 ? 0 : 40, share: 0, status: ["wait", "wait", "wait", "cancel", "noshow"][Math.floor(i / 40) % 5], note: i % 6 ? "" : "qeyd " + i, settled: i % 9 === 0, service: "Ruqya", confirmed: i % 2 === 0, place: i % 8 ? "ofis" : "ev", follow: i % 7 === 0 ? 1 : 0, created_by: i % 2 ? L.AGENT : L.OWNER, created_at: new Date(Date.parse(ds + "T08:00:00Z") - 3 * 864e5).toISOString(), updated_at: "2026-12-16T08:00:00Z" }); }
  return db;
}
const waitCK = async (p, ms) => { for (let i = 0; i < ms / 500; i++) { if (await p.evaluate((k) => !!localStorage.getItem(k), CK)) return true; await p.waitForTimeout(500); } return false; };
const calHtml = (p) => p.evaluate(() => { const c = document.getElementById("cal"); if (!c) return ""; const x = c.cloneNode(true); x.querySelectorAll(".nowline").forEach((e) => e.remove()); return x.innerHTML.replace(/ style="[^"]*"/g, ""); });
module.exports = async () => {
  // 1. shorter copy, same calendar from it
  let s = await L.open(L.OWNER, { db: bigDb(600), clock: CLOCK, viewport: { width: 360, height: 640 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 });
    check(await waitCK(p, 40000), "the offline copy is written");
    const ck = await p.evaluate((k) => localStorage.getItem(k), CK), o = JSON.parse(ck), n = o.s.appts.length;
    const per = JSON.stringify(o.s.appts).length / n;
    check(n > 300, "the copy has the bookings of the window: " + n);
    check(!/"_lane"|"_nl"/.test(ck), "no drawing-only fields in the copy");
    check(per < 300, "a booking takes under 300 letters in the copy (was ≈430): " + per.toFixed(0));
    await L.goDay(p, addD(D, -2)); await p.waitForTimeout(600);
    const before = await calHtml(p);
    check(before.length > 500 && /Pasiyent/.test(before), "the day shows bookings: " + before.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300));
    await p.route("**/rest/v1/**", (r) => r.abort("internetdisconnected"));
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    await L.goDay(p, addD(D, -2)); await p.waitForTimeout(800);
    const after = await calHtml(p);
    check(after === before, "the calendar drawn from the copy without internet is the same as from the server (" + before.length + " / " + after.length + ")");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // 2. a copy too big for the storage keeps the last week and the days ahead
  s = await L.open(L.OWNER, { db: bigDb(600), clock: CLOCK, viewport: { width: 360, height: 640 }, init: [(ck) => {
    const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) {
      const q = +sessionStorage.getItem("c3q") || 0; if (k === ck && q && String(v).length > q) { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; }
      return set.call(this, k, v); }; }, CK] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 });
    check(await waitCK(p, 40000), "(the full copy is written first)");
    const full = await p.evaluate((k) => localStorage.getItem(k).length, CK);
    await p.evaluate(([k, q]) => { sessionStorage.setItem("c3q", String(q)); localStorage.removeItem(k); }, [CK, Math.floor(full * 0.6)]);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 });
    const ok = await waitCK(p, 40000);
    const o = ok ? await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), CK) : null;
    check(o && o.s.cf === addD(D, -7) && o.s.appts.length > 50 && o.s.appts.every((a) => a.date >= o.s.cf), "a copy that does not fit keeps the last week and the days ahead: " + (o ? o.s.cf + " " + o.s.appts.length : "no copy"));
    await p.route("**/rest/v1/**", (r) => r.abort("internetdisconnected"));
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => ({ login: !!document.getElementById("l-mail"), ev: document.querySelectorAll("#cal .ev, #main .lrow, #main .row").length, txt: document.getElementById("main").innerText.slice(0, 80) }));
    check(!st.login && st.ev > 0, "without internet the app starts from the cut copy with today's bookings: " + JSON.stringify(st));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // 3. a delete waiting for «Geri al» is kept although the storage is full
  s = await L.open(L.AGENT, { viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    await p.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) {
      if (k === "ruqya.pdel" && this.getItem("ruqya.cache.v1") !== null) { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; }
      return set.call(this, k, v); }; });
    await p.reload(); await p.waitForSelector("#cal .ev", { timeout: 15000 }); await p.waitForTimeout(800);
    await p.evaluate(() => localStorage.setItem("ruqya.cache.v1", "{}"));   // stands for a big copy
    await p.click("#cal .ev"); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(800); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(400);
    const pd = await p.evaluate(() => localStorage.getItem("ruqya.pdel"));
    check(pd && /appts/.test(pd), "the waiting delete is written on the phone although the storage was full: " + pd);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // 4. a weak phone keeps at most 4 days' pictures (each a few hundred elements)
  s = await L.open(L.OWNER, { db: bigDb(1200), clock: CLOCK, userAgent: UA_OLD, viewport: { width: 360, height: 640 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    check(await p.evaluate(() => document.documentElement.classList.contains("lite")), "(the old Android is a LITE phone)");
    const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable");
    const nodes = async () => { await cdp.send("HeapProfiler.collectGarbage"); const m = (await cdp.send("Performance.getMetrics")).metrics.find((x) => x.name === "Nodes"); return m.value; };
    let maxDet = 0;
    for (let i = 0; i < 9; i++) { await p.click('#top [data-act="shift"][data-n="-1"]'); await p.waitForTimeout(1300);
      const all = await nodes(), inDoc = await p.evaluate(() => { let n = 1; const w = document.createTreeWalker(document, NodeFilter.SHOW_ALL); while (w.nextNode()) n++; return n; });
      maxDet = Math.max(maxDet, all - inDoc); }
    const perDay = await p.evaluate(() => { const m = document.getElementById("main"), t = document.getElementById("top"); let n = 0; const w = document.createTreeWalker(m, NodeFilter.SHOW_ALL); while (w.nextNode()) n++; const w2 = document.createTreeWalker(t, NodeFilter.SHOW_ALL); while (w2.nextNode()) n++; return n; });
    console.log("    lite: nodes outside the screen ≈", maxDet, "one day ≈", perDay);
    check(maxDet < perDay * 7, "a LITE phone keeps fewer days' pictures in memory (≈" + Math.round(maxDet / perDay) + " days' worth outside the screen)");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
