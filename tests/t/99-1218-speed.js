// 18.12 (3) (speed and smoothness on the oldest phones; measured with CPU ×6 at 360×640 and 6 000 bookings):
// 1. the narrow side-by-side calendar blocks (name written top to bottom) were sized one block at a time — change,
//    measure, change, measure: up to 6 page layouts per block at every drawing of a day. Now all blocks are changed
//    together and then measured together: the number of layouts no longer grows with the number of blocks, and the
//    sizes found are the same;
// 2. the slide of the next day put its distance into a CSS variable on the calendar — every element of the day was
//    re-styled at the start and at the end of the slide. Where the phone can, the slide now runs from the script;
// 3. after a start from the copy on the phone, the same data coming from the server is not written again (1–2 MB);
// 4. a slow phone (lite) searches the patients after a short pause in typing, not after each letter.
const L = require("../lib");
const { check } = L;
const CK = "ruqya.cache.v1";

// a busy day range: every specialist has three bookings side by side each hour (narrow, tall blocks)
function busyDb(day) {
  const db = L.seed();
  db.appts = [];
  for (let dd = -3; dd <= 3; dd++) {
    const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + dd); const ds = d.toISOString().slice(0, 10);
    for (const rid of [L.R1, L.R2]) for (let h = 9; h < 17; h += 2) for (let k = 0; k < 3; k++)
      db.appts.push({ id: L.uuid(), reader_id: rid, date: ds, time: String(h).padStart(2, "0") + ":00", duration: 90, name: "Aysel Məmmədova " + h + k, phone: "050 111 2" + h + " " + k + "3", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: k === 0, place: "ofis", follow: 0, created_by: L.AGENT, created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T08:00:00Z" });
  }
  return db;
}

module.exports = async () => {
  const day = "2026-12-17";
  // ---- 1 + 2: layouts per day drawing, the slide ----
  let s = await L.open(L.OWNER, { db: busyDb(day), viewport: { width: 360, height: 640 }, clock: day + "T06:00:00Z" });
  try {
    const p = s.page; await p.locator("#cal .ev").first().waitFor({ timeout: 20000 }); await p.waitForTimeout(2500);
    const narrow = await p.evaluate(() => [].filter.call(document.querySelectorAll("#cal .ev"), (e) => e.clientWidth < 60).length);
    check(narrow >= 20, "the test day has many narrow blocks: " + narrow);
    check(await p.evaluate(() => document.querySelectorAll("#cal .ev.vnm").length) >= 10, "the narrow blocks show the name top to bottom");
    const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable");
    const lc = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "LayoutCount").value;
    // the slide: right after ›, the calendar slides without a CSS variable on it
    const sl = await p.evaluate(() => new Promise((res) => {
      document.querySelector('#top [data-act="shift"][data-n="1"]').click();
      setTimeout(() => { const c = document.getElementById("cal"); res({ cls: c.className, din: c.style.getPropertyValue("--din"), anim: c.getAnimations ? c.getAnimations().length : -1, tr: getComputedStyle(c).transform }); }, 40);
    }));
    check(/\binR\b/.test(sl.cls), "the next day slides in: " + sl.cls);
    check(!sl.din, "no CSS variable on the calendar during the slide (it re-styled the whole day): " + sl.din);
    check(sl.anim >= 1 && sl.tr !== "none", "the slide runs (moved at 40 ms): " + JSON.stringify(sl));
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => { const c = document.getElementById("cal"); return { cls: c.className, anim: c.getAnimations ? c.getAnimations().length : 0, tr: c.style.transform }; });
    check(!/\b(inR|inL|wa)\b/.test(after.cls) && !after.anim && !after.tr, "after the slide nothing stays: " + JSON.stringify(after));
    // a day never drawn before (far away from the days drawn ahead), then its neighbours drawn ahead while idle
    await p.waitForTimeout(2500);
    await L.goDay(p, "2026-12-19"); await p.waitForTimeout(2500);
    const l0 = await lc();
    await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(3000);   // 20.12 (+ 19.12 in the other view ahead)
    const lays = (await lc()) - l0;
    const fitted = await p.evaluate(() => [document.querySelector("#top .label").getAttribute("data-d"), document.querySelectorAll("#cal .ev").length, document.querySelectorAll("#cal .ev.vnm").length]);
    check(fitted[2] >= 10, "the new day is fitted too: " + fitted);
    check(lays < 50, "layouts for a day with ~24 narrow blocks (and the days drawn ahead) stay few — was ~5 per block: " + lays);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // ---- 3: the same data is not written again after a start from the copy ----
  s = await L.open(L.OWNER, { db: L.seed(), init: [() => { window.__ckw = 0; const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "ruqya.cache.v1") window.__ckw++; return o.apply(this, arguments); }; }, null] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    for (let i = 0; i < 40 && !(await p.evaluate((k) => !!localStorage.getItem(k), CK)); i++) await p.waitForTimeout(300);
    check(await p.evaluate((k) => !!localStorage.getItem(k), CK), "the copy is written after the first load");
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(9000);
    const w = await p.evaluate(() => window.__ckw);
    check(w === 0, "a start from the copy with the same data from the server writes nothing (was 1–2 MB each start): " + w);
    // a real change is still written
    const a = s.db.appts[0]; a.name = "Yeni Ad"; a.updated_at = new Date(Date.now() + 1000).toISOString();
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    for (let i = 0; i < 40 && !(await p.evaluate(() => window.__ckw)); i++) await p.waitForTimeout(300);
    const st = await p.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k)).s.appts.map((x) => x.name); } catch (e) { return []; } }, CK);
    check(st.indexOf("Yeni Ad") >= 0, "changed data is still written to the copy: " + st.join(","));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // ---- 4: lite phone: search after a short pause in typing ----
  s = await L.open(L.OWNER, { db: L.seed(), init: [() => { try { localStorage.setItem("ruqya.lite", "1"); } catch (e) {} }, null] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    check(await p.evaluate(() => document.documentElement.classList.contains("lite")), "lite mode is on");
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(800);
    const r = await p.evaluate(() => new Promise((res) => {
      const pl = document.getElementById("plist"), h0 = pl.innerHTML, q = document.getElementById("q");
      q.value = "zzzz"; q.dispatchEvent(new Event("input", { bubbles: true }));
      setTimeout(() => { const mid = document.getElementById("plist").innerHTML === h0; setTimeout(() => res({ mid, end: document.getElementById("plist").innerHTML !== h0 }), 400); }, 180);
    }));
    check(r.mid, "a slow phone does not search 0.18 s after a letter (the next letter may come)");
    check(r.end, "it searches after the pause");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
