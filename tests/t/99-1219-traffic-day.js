// 19.12 (round 8, traffic): one phone's whole working day (08:00–22:00 Baku, page clock pinned and run minute by minute):
// live line up most of the day and down twice for 10 minutes, the app in the background over lunch, 60 changes made on
// other phones, «Statistika» opened 5 times and «Pasiyentler» 10 times. Every request is recorded (method, path, query,
// answer size) and grouped by kind; TRAFFIC_TABLE=1 prints the table. The guards below hold the reductions of 19.12.
// Before (mock data: 1200 bookings in the window, 1400 older): 1247 requests, 7.9 MB of JSON (~1.6 MB gzipped) — 57 reads
// of the patients' marks (any change anywhere re-read them every 15 minutes), a whole copy at each drop of the live line.
// After: 1169 requests, 4.3 MB (~0.86 MB): the marks only when what they depend on changed (marksSig) or on «Pasiyentlər»,
// a short drop of the line asks only «what changed», the minute tick does not start a whole copy while one is on its way.
const L = require("../lib");
const { check } = L;
const DAY = "2026-12-19", T0 = Date.parse(DAY + "T04:00:00Z");   // 08:00 in Baku
const kind = (m, u) => {
  if (/version\.txt/.test(u)) return "version.txt";
  if (/\?check=/.test(u)) return "page (no version.txt)";
  if (/\/auth\/v1\//.test(u)) return "auth";
  if (/rpc\/ruqya_patient_marks/.test(u)) return "marks";
  if (/rpc\/ruqya_hist/.test(u)) return "hist";
  if (/rpc\//.test(u)) return "rpc other";
  if (/\/registrations/.test(u)) return "registrations";
  if (/\/app_errors/.test(u)) return "errors";
  if (/\/appts\?/.test(u) && /updated_at=gt/.test(u)) return "poll: changed rows";
  if (m === "HEAD") return "poll: counts";
  if (/\/(readers|staff|breaks)\?/.test(u) && !/order=/.test(u)) return "smallDiff";
  if (/\/appts\?/.test(u) && /date=lt|date=gte\.[^&]*&date=lt/.test(u) && !/created_at=gte/.test(u)) return "history pages";
  if (/\/rest\/v1\//.test(u)) return m === "GET" ? "refresh" : "writes";
  return "other";
};
module.exports = async () => {
  const db = L.seed(), rd = [L.R1, L.R2], iso = (ms) => new Date(ms).toISOString();
  for (let i = 3; i <= 6; i++) { const id = "aaaaaaaa-0000-4000-8000-00000000000" + i; rd.push(id); db.readers.push({ id, name: "Oxuyan " + i, archived: false, created_at: "2026-11-0" + i + "T00:00:00Z", color: "#4a7fc9", price: 0, share: 0 }); }
  db.breaks = [{ id: L.uuid(), reader_id: null, title: "Nahar", start_time: "13:00", end_time: "14:00", days: null, date_from: null, date_to: null, skip: [] }];
  // ≈ 60 days back and 14 ahead, 24 bookings a day; 2 years before that 6 a day (the history)
  const names = ["Aysel Məmmədova", "Rəşad Əliyev", "Günel Həsənova", "Elvin Quliyev", "Leyla Hüseynova", "Tural İsmayılov", "Nərmin Babayeva", "Orxan Kərimov"];
  const day0 = Date.parse(DAY + "T12:00:00Z");
  let n = 0;
  const add = (off, k) => { for (let j = 0; j < k; j++) { const d = iso(day0 + off * 864e5).slice(0, 10), c = iso(day0 + Math.min(off, 0) * 864e5 - 3 * 864e5 - j * 6e4); n++;
    db.appts.push({ id: L.uuid(), reader_id: rd[j % rd.length], date: d, time: String(9 + (j % 12)).padStart(2, "0") + ":00", duration: 60, name: names[n % 8] + " " + (n % 97), phone: "050 " + String(1000000 + (n % 4000) * 37).slice(1, 4) + " " + String(n % 100).padStart(2, "0") + " " + String((n * 7) % 100).padStart(2, "0"),
      price: 50, share: 0, status: off < 0 && j % 9 === 0 ? "cancel" : "wait", note: j % 4 ? "" : "Qeyd: baş ağrısı", settled: false, service: j % 3 ? "Ruqya" : "Hicamə", confirmed: off < 0, place: "ofis", follow: 0, created_by: j % 2 ? L.AGENT : L.OWNER, created_at: c, updated_at: c }); } };
  for (let off = -760; off < -60; off++) add(off, 2);
  for (let off = -60; off <= 14; off++) add(off, 16);
  db.registrations = []; for (let i = 0; i < 120; i++) db.registrations.push({ id: L.uuid(), phone: "+99450" + String(1000000 + i), created_by: L.AGENT, created_at: iso(T0 - i * 3 * 3600e3) });
  const s = await L.open(L.AGENT, { db, rt: true, clock: iso(T0) });
  const rec = [];
  const v = (await (await require("fs").promises.readFile(require("path").join(__dirname, "../../index.html"), "utf8")).match(/APP_VERSION="(\d+)"/))[1];
  await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, contentType: "text/plain", body: v + "\n" }));
  s.page.on("requestfinished", async (q) => { const u = q.url(); if (/^http:\/\/127\.0\.0\.1/.test(u) && !/version\.txt|\?check=/.test(u)) return;
    let b = 0; try { const r = await q.response(); b = r ? (await r.body()).length : 0; } catch (e) {} rec.push({ m: q.method(), u, k: kind(q.method(), u), b, at: curMin }); });
  const rtSent = []; let curMin = 0;
  // the network answers within the minute (the page clock is moved on only when no request is on its way)
  // 28.12: the requests themselves, not a number: those already on their way when the counting began took it below zero, and then one slow
  // answer was not waited for at all
  const way = new Set(); s.page.on("request", (q) => way.add(q)); s.page.on("requestfinished", (q) => way.delete(q)); s.page.on("requestfailed", (q) => way.delete(q));
  // 28.12: it waited 3 s at most: on a busy machine an answer took longer, the clock went on 60 s meanwhile, the app's own 25 s limit
  // cut the load off and it was asked again (whole copies at 181, 182, 185 — in the version before too). An answer is waited for to its
  // end, and a load read page by page to its last page.
  const settle = async () => { let quiet = way.size > 0 ? 0 : 3; for (let i = 0; i < 600 && quiet < 3; i++) { await s.page.waitForTimeout(50); quiet = way.size > 0 ? 0 : quiet + 1; } };
  const rtc = (type, row) => { if (!s.ctl.rtJoined) return; rtSent.push(JSON.stringify(row).length + 400); s.ctl.rt(type, "appts", row, { id: row.id }); };
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    // the day starts with the copy kept on the phone from yesterday: the page is opened again, every request recorded
    rec.length = 0; s.ctl.rtJoined = false; await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    await p.waitForTimeout(1500);
    for (const r of rec) r.k = "startup: " + r.k;
    const hide = (on) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, on);
    const tab = async (t) => { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(400); };
    let changes = 0; const W0 = Date.now();
    const change = async (min) => { const a = db.appts[db.appts.length - 1 - (changes * 13) % 400], now = T0 + min * 60000 + 5000; changes++;
      if (changes % 6 === 0) { const r = { ...a, id: L.uuid(), name: "Yeni " + changes, created_at: iso(now), updated_at: iso(now) }; db.appts.push(r); rtc("INSERT", r); }
      else { a.note = "dəyişdi " + changes; a.updated_at = iso(now); rtc("UPDATE", a); } };
    const statsAt = [60, 200, 380, 560, 760], patAt = [30, 100, 160, 250, 330, 420, 480, 600, 700, 800];
    for (let m = 1; m <= (+process.env.DAYMIN || 840); m++) {
      curMin = m;
      if (m === 120 || m === 600) { s.ctl.rtOn = false; try { s.ctl.rtWs.close(); } catch (e) {} }   // the live line down for 10 minutes
      if (m === 130 || m === 610) s.ctl.rtOn = true;
      if (m === 300) await hide(true);                                            // lunch: 13:00–14:00 in the background
      if (m === 360) { await hide(false); await p.waitForTimeout(100); await settle(); }
      if (m % 14 === 7 && changes < 60) await change(m);
      await settle(); await p.clock.fastForward(60000); await p.waitForTimeout(60); await settle();
      if (process.env.TRAFFIC_TABLE && m % 10 === 0) console.log("  min", m, "req", rec.length, ((Date.now() - W0) / 1000).toFixed(0) + "s");
      if (statsAt.includes(m)) { await tab("stats"); await p.waitForTimeout(800); await tab("day"); }
      if (patAt.includes(m)) { await tab("patients"); await p.waitForTimeout(800); await tab("day"); }
    }
    await p.waitForTimeout(1500);
    const g = {};
    for (const r of rec) { const x = g[r.k] || (g[r.k] = { n: 0, b: 0, q: {} }); x.n++; x.b += r.b; const sh = r.m + " " + r.u.replace(/^https?:\/\/[^/]+/, "").replace(/(gt|gte|lt)\.[0-9T:.%Z-]+/g, "$1.*").replace(/\?\d+$/, "?…").slice(0, 110); x.q[sh] = (x.q[sh] || 0) + 1; }
    g["realtime messages (est.)"] = { n: rtSent.length, b: rtSent.reduce((a, b) => a + b, 0), q: {} };
    const tot = Object.values(g).reduce((a, x) => ({ n: a.n + x.n, b: a.b + x.b }), { n: 0, b: 0 });
    if (process.env.TRAFFIC_TABLE) {
      console.log("kind".padEnd(34), "req".padStart(5), "KB json".padStart(9), "KB gz~".padStart(8));
      for (const [k, x] of Object.entries(g).sort((a, b) => b[1].b - a[1].b)) { console.log(k.padEnd(34), String(x.n).padStart(5), (x.b / 1024).toFixed(1).padStart(9), (x.b / 5120).toFixed(1).padStart(8)); for (const [q, c] of Object.entries(x.q).sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log("     ", String(c).padStart(4), q); }
      console.log("full copies at minute:", rec.filter((r) => /appts\?select=\*&date=gte/.test(r.u)).map((r) => r.at).join(","), " marks at:", rec.filter((r) => /marks\?order=k.asc&offset=0/.test(r.u)).map((r) => r.at).join(","));
      if (process.env.TRAFFIC_AT) rec.filter((r) => Math.abs(r.at - +process.env.TRAFFIC_AT) <= 3).forEach((r) => console.log("   @", r.at, r.m, r.u.replace(/^https?:\/\/[^/]+/, "").slice(0, 120)));
      console.log("TOTAL".padEnd(34), String(tot.n).padStart(5), (tot.b / 1024).toFixed(1).padStart(9), (tot.b / 5120).toFixed(1).padStart(8), "changes", changes);
    }
    check(changes === 60, "60 changes made: " + changes);
    // the guards of 19.12 (before: 56 reads of the marks, 7 whole copies, one at each drop of the live line, two on coming back from lunch; 8.4 MB of JSON)
    const fullAt = rec.filter((r) => /appts\?select=\*&date=gte[^&]*&order=date\.desc%2Cid\.asc&offset=0/.test(r.u)).map((r) => r.at);
    const marksN = rec.filter((r) => /ruqya_patient_marks\?order=k\.asc&offset=0/.test(r.u)).length;
    check(marksN <= 20, "the marks are read again only when a patient, a status or an author changed (or every 3 hours): " + marksN + " reads (were 57)");
    check(!fullAt.some((m) => (m > 120 && m <= 128) || (m > 600 && m <= 608)), "a short drop of the live line does not read the whole copy: " + fullAt.join(","));
    check(fullAt.filter((m) => m >= 358 && m <= 362).length === 1, "back from lunch: the whole copy once, not twice: " + fullAt.join(","));
    check(fullAt.length <= 5, "whole copies a day: " + fullAt.length + " (were 7): " + fullAt.join(","));
    check(tot.b < 6.5e6, "the day's answers under 6.5 MB of JSON (were 8.4 MB): " + (tot.b / 1048576).toFixed(2) + " MB");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    module.exports.last = { g, tot };
  } finally { await s.close(); }
};
