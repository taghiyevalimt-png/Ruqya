// 18.12 (round 5, long-run stability): a phone left open on the reception desk all day. The page clock runs from 08:00
// Baku through midnight to 02:00 (18 simulated hours) while other phones add, change and delete bookings every 1–3
// minutes over the live line; the live line drops twice for 5 minutes, the internet goes away twice for 2 minutes, the
// app goes to the background and back, the user switches tabs, opens and closes forms and the statistics. Every
// simulated hour: requests by kind, JS heap after GC, DOM nodes, JS event listeners, live timers (setTimeout/setInterval
// counted by an init script). Expected: flat curves, no request storm, no page errors or app_errors, and at the end the
// calendar shows exactly the bookings of the database. SOAK_PRINT=1 prints the hourly table.
const L = require("../lib");
const { check } = L;
// counts the live timers of the page: wraps the clock's fake setTimeout/setInterval once Playwright installs them
const INIT = [() => {
  var live = {}; window.__tm = live;
  ["setTimeout", "setInterval"].forEach(function (nm) {
    var impl = window[nm];
    Object.defineProperty(window, nm, { configurable: true, set: function (v) { window.__tmSet = 1; impl = v; }, get: function () {
      if (!window.__tmSet) return impl;
      return function (fn, ms) { var id; var f = typeof fn === "function" && nm === "setTimeout" ? function () { delete live["t" + id]; return fn.apply(this, arguments); } : fn;
        var a = [f, ms]; for (var i = 2; i < arguments.length; i++) a.push(arguments[i]); id = impl.apply(window, a); live[(nm === "setTimeout" ? "t" : "i") + id] = 1; return id; }; } });
  });
  ["clearTimeout", "clearInterval"].forEach(function (nm) {
    var impl = window[nm];
    Object.defineProperty(window, nm, { configurable: true, set: function (v) { impl = v; }, get: function () {
      if (!window.__tmSet) return impl; return function (id) { delete live["t" + id]; delete live["i" + id]; return impl.call(window, id); }; } });
  });
}, undefined];
module.exports = async () => {
  let seedN = 7; const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
  const d0 = L.bakuToday(0), start = Date.parse(d0 + "T04:00:00Z"), HOURS = 18, STEP = 2;   // 08:00 Baku → 02:00 next day
  const db = L.seed(); db.appts = [];
  const iso = (ms) => new Date(ms).toISOString(), dayOf = (ms) => iso(ms + 4 * 3600e3).slice(0, 10), addD = (d, n) => iso(Date.parse(d + "T12:00:00Z") + n * 864e5).slice(0, 10);
  const mk = (date, i) => ({ id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, date, time: String(9 + (i % 10)).padStart(2, "0") + ":" + (i % 4 ? "00" : "30"), duration: 60, name: "Pasiyent " + i, phone: "050" + (2000000 + i), price: 50, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: iso(start - 864e5), updated_at: iso(start - 864e5) });
  for (let i = 0; i < 300; i++) db.appts.push(mk(addD(d0, (i % 40) - 25), i));
  const s = await L.open(L.OWNER, { db, rt: true, clock: start, init: INIT, viewport: { width: 360, height: 640 } });
  const rows = [];
  try {
    const p = s.page, cdp = await p.context().newCDPSession(p);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    check(s.ctl.rtJoined, "the live line is up");
    await cdp.send("Performance.enable");
    const hide = (h) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    const snap = async (h) => {
      await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage");
      const m = {}; (await cdp.send("Performance.getMetrics")).metrics.forEach((x) => (m[x.name] = x.value));
      const pg = await p.evaluate(() => ({ timers: Object.keys(window.__tm).length, ints: Object.keys(window.__tm).filter((k) => k[0] === "i").length, dom: document.getElementsByTagName("*").length }));
      const kinds = {}; s.ctl.log.forEach((l) => { const k = l.split("?")[0].replace(/^(\S+) \/rest\/v1\//, "$1 ").replace(/^(\S+) \/auth\/v1\//, "$1 auth/"); kinds[k] = (kinds[k] || 0) + 1; });
      rows.push({ h, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes, dom: pg.dom, listeners: m.JSEventListeners, timers: pg.timers, intervals: pg.ints, req: s.ctl.log.length, kinds });
      s.ctl.log.length = 0;
    };
    s.ctl.log.length = 0; await snap(0);
    const live = new Set(db.appts.map((a) => a.id));
    let nextEv = 1, i = 1000, rtDownUntil = -1, offUntil = -1, hidUntil = -1;
    const tabs = ["day", "patients", "stats", "day", "readers", "day"];
    for (let t = STEP; t <= HOURS * 60; t += STEP) {
      await p.clock.fastForward(STEP * 60000); await p.waitForTimeout(25);
      const now = start + t * 60000, today = dayOf(now);
      // another phone writes (every 1–3 minutes): new bookings today/tomorrow, changes, deletions
      while (nextEv <= t) {
        nextEv += 1 + Math.floor(rnd() * 3);
        const x = rnd(), ups = db.appts.filter((a) => a.date >= today && a.date <= addD(today, 1));
        let type, rec, old;
        if ((x < 0.4 || ups.length < 22) && ups.length < 34) {   // the day's load stays about the same: a growth is the app's, not the data's
          rec = mk(rnd() < 0.6 ? today : addD(today, 1), i++); rec.created_at = rec.updated_at = iso(now); db.appts.push(rec); live.add(rec.id); type = "INSERT"; }
        else if (x < 0.7 && ups.length < 34) { const a = ups[Math.floor(rnd() * ups.length)]; a.confirmed = !a.confirmed; a.note = "n" + t; a.time = String(9 + Math.floor(rnd() * 10)).padStart(2, "0") + ":00"; a.updated_at = iso(now); rec = a; old = { id: a.id }; type = "UPDATE"; }
        else { const a = ups[Math.floor(rnd() * ups.length)]; db.appts.splice(db.appts.indexOf(a), 1); live.delete(a.id); rec = null; old = { id: a.id }; type = "DELETE"; }
        if (t >= rtDownUntil && t >= offUntil && s.ctl.rtOn) { try { s.ctl.rt(type, "appts", rec, old); } catch (e) {} }
      }
      // the live line drops for 5 minutes (hours 3 and 10)
      if (t === 180 || t === 600) { s.ctl.rtOn = false; try { s.ctl.rtWs.close(); } catch (e) {} rtDownUntil = t + 5; }
      if (rtDownUntil > 0 && t >= rtDownUntil && !s.ctl.rtOn) s.ctl.rtOn = true;
      // the internet goes away for 2 minutes (hours 5 and 13)
      if (t === 300 || t === 780) { s.ctl.offline = true; await s.context.setOffline(true); offUntil = t + 2; }
      if (offUntil > 0 && t >= offUntil && s.ctl.offline) { s.ctl.offline = false; await s.context.setOffline(false); }
      // background and back: every 47 minutes for 6–30 minutes
      if (t % 47 === 0 && hidUntil < t) { await hide(true); hidUntil = t + 6 + Math.floor(rnd() * 12) * 2; }
      if (hidUntil > 0 && t >= hidUntil) { await hide(false); hidUntil = -1; }
      if (hidUntil < 0 && t % 6 === 0) {
        // the user: a tab every 6 minutes, a new-booking form or a booking's card every 12, the statistics in the cycle
        const tb = tabs[(t / 6) % tabs.length];
        await p.click('#tabs [data-tab="' + tb + '"]').catch(() => {}); await p.waitForTimeout(40);
        if (tb === "day" && t % 12 === 0) {
          if (t % 24 === 0) await p.click("#fab").catch(() => {}); else await p.click('#cal [data-act="view-appt"]', { timeout: 1000 }).catch(() => {});
          await p.waitForTimeout(60); await p.click('#sheet [data-act="close"]', { timeout: 1000 }).catch(() => {}); await p.waitForTimeout(40);
        }
      }
      if (t % 60 === 0) await snap(t / 60);
    }
    if (hidUntil > 0) await hide(false);
    // the screen at the end: today's calendar = the database
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(100);
    await p.clock.fastForward(3 * 60000); await p.waitForTimeout(800);
    const today = dayOf(start + (HOURS * 60 + 3) * 60000);
    await L.goDay(p, today); await p.waitForTimeout(300);
    const shown = (await p.evaluate(() => [...document.querySelectorAll('#cal [data-act="view-appt"]')].map((e) => e.getAttribute("data-id")))).sort();
    const want = db.appts.filter((a) => a.date === today && a.status !== "cancel").map((a) => a.id).sort();
    if (process.env.SOAK_PRINT) { console.log(" h  heapMB nodes  dom listen timers ints req  kinds"); rows.forEach((r) => console.log(String(r.h).padStart(2), String(r.heapMB).padStart(6), String(r.nodes).padStart(5), String(r.dom).padStart(5), String(r.listeners).padStart(5), String(r.timers).padStart(5), String(r.intervals).padStart(4), String(r.req).padStart(4), JSON.stringify(r.kinds))); console.log("shown", shown.length, "want", want.length, "errors", s.errors.length); }
    // 18.12 (5): every live change of a booking was also kept in a list (rtLog, up to 400 whole rows) that only a full
    // load on its way needs — on a phone open all day ~1 MB held for nothing. 400 changes of one booking with a long
    // note: after GC the heap is back near where it was (old: +1.6 MB and more)
    const heap = async () => { await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage"); const m = {}; (await cdp.send("Performance.getMetrics")).metrics.forEach((x) => (m[x.name] = x.value)); return m.JSHeapUsedSize / 1048576; };
    await p.waitForTimeout(2000); const h0 = await heap(), a9 = db.appts.find((a) => a.date === today);
    for (let k = 0; k < 400; k++) { a9.note = String(k).padStart(4, "0") + "x".repeat(3996); a9.updated_at = iso(Date.now() + k); s.ctl.rt("UPDATE", "appts", a9, { id: a9.id }); if (k % 50 === 49) await p.waitForTimeout(100); }
    await p.waitForTimeout(1500); const h1 = await heap();
    if (process.env.SOAK_PRINT) console.log("400 long live changes: heap", h0.toFixed(2), "→", h1.toFixed(2));
    check(h1 - h0 < 0.8, "400 live changes are not all kept in memory: heap +" + (h1 - h0).toFixed(2) + " MB");
    const errPosts = rows.reduce((n, r) => n + (r.kinds["POST app_errors"] || 0), 0);
    check(!s.errors.length, "no page errors: " + s.errors.slice(0, 3).join(" | "));
    check(!errPosts, "no app_errors posted: " + errPosts);
    check(JSON.stringify(shown) === JSON.stringify(want), "after 18 hours the calendar shows the database's bookings of " + today + ": shown " + shown.length + ", want " + want.length);
    const body = rows.slice(2), mx = (k) => Math.max(...body.map((r) => r[k])), mn = (k) => Math.min(...body.map((r) => r[k]));
    const late = (k) => Math.max(...body.slice(-5).map((r) => r[k])), early = (k) => Math.max(...body.slice(0, -5).map((r) => r[k]));
    check(late("timers") <= early("timers") + 4, "live timers do not grow: " + body.map((r) => r.timers).join(","));
    check(mx("intervals") <= mn("intervals") + 1, "intervals do not grow: " + body.map((r) => r.intervals).join(","));
    check(mx("listeners") <= mn("listeners") * 1.25 + 20, "event listeners do not grow: " + body.map((r) => r.listeners).join(","));
    check(mx("heapMB") <= mn("heapMB") * 1.35 + 1, "the heap does not grow: " + body.map((r) => r.heapMB).join(","));
    check(mx("nodes") <= mn("nodes") * 1.5 + 300, "DOM nodes (with detached) do not grow: " + body.map((r) => r.nodes).join(","));
    check(mx("req") <= 160, "no request storm in any hour: " + rows.map((r) => r.req).join(","));
  } finally { await s.close(); }
};
