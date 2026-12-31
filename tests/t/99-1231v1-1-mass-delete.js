// 31.12: the owner removed 175 old bookings right in the database. A DELETE brings only the id and «what changed» counts only the loaded
// weeks, so bookings older than those stayed on every phone: the deleted patients in «Pasiyentlər», the 🚫 of deleted cancellations — live,
// after sleeping and after a restart (the history is kept for the day), until the loaded weeks moved on (the next month).
const L = require("../lib"), { check } = L;
const hide = (p, h) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, h);
let n = 0;
const mk = (name, d, x) => Object.assign({ id: L.uuid(), reader_id: L.R1, date: d, time: "10:00", duration: 60, name, phone: "050 222 33 " + (10 + n++), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: d + "T06:00:00+00:00", updated_at: d + "T06:00:00+00:00" }, x);
module.exports = async () => {
  for (const mode of ["live", "sleep", "restart", "live, stats", "sleep, stats", "restart, stats"]) { const st = / stats/.test(mode);
    const db = L.seed(), del = [0, 1, 2, 3, 4].map((i) => mk("Silinən" + i, "2026-11-1" + i)), C = { status: "cancel", phone: "050 777 66 55" };
    del.push(mk("Ləğvçi", "2026-11-05", C), mk("Ləğvçi", "2026-11-06", C));
    // in the loaded weeks, and one written lately for an old day (in the loaded copy, but outside its count)
    if (st) del.push(mk("Silinən7", "2026-12-20"), mk("Silinən8", "2026-11-03", { created_at: "2026-12-15T06:00:00+00:00" }));
    db.appts = del.concat([mk("Qalan", "2026-11-08"), mk("Yeni", "2027-01-04")]);
    const s = await L.open(L.OWNER, { db, clock: "2027-01-05T08:00:00Z", rt: true });
    try {
      const p = s.page, up = async () => { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500); await p.clock.runFor(6000); };
      const see = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500); return p.evaluate(() => [...new Set(document.querySelector("#main").textContent.match(/Silinən\d|Ləğvçi|Qalan|Yeni/g) || [])].sort().join() + "|" + document.querySelectorAll("#main .cxs").length); };
      const dec = async () => { await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(1200); return p.$$eval("#main .pertot b.num", (x) => x.map((b) => b.textContent.trim()).join()); };
      await up();
      const b = await see(); check(b === "Ləğvçi,Qalan,Silinən0,Silinən1,Silinən2,Silinən3,Silinən4," + (st ? "Silinən7,Silinən8," : "") + "Yeni|1", mode + ", before: " + b);
      if (st) check(await dec() === "2,1,0", mode + ", December before: " + await dec());
      if (/^sleep/.test(mode)) await hide(p, true);
      db.appts = db.appts.filter((a) => !del.includes(a));
      if (/^live/.test(mode)) del.forEach((a) => s.ctl.rt("DELETE", "appts", null, { id: a.id }));
      if (/^restart/.test(mode)) { await p.reload(); await up(); }
      if (/^sleep/.test(mode)) { await p.clock.setSystemTime(await p.evaluate(() => Date.now() + 10 * 60000)); await hide(p, false); await p.waitForTimeout(1500); await p.clock.runFor(8000); }
      const a = await see(); check(a === "Qalan,Yeni|0", mode + ", after: " + a);
      if (st) check(await dec() === "0,0,0", mode + ", December after: " + await dec());
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // a server that counts otherwise than the history (it never gets equal): read again once, not at every return
  const db = L.seed(); db.appts = [mk("Qalan", "2026-11-08")]; const s = await L.open(L.OWNER, { db, clock: "2027-01-05T08:00:00Z" });
  try { const p = s.page; await p.route(/appts\?.*status=neq\.hold/, (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-expose-headers": "*", "content-range": "*/7" }, body: "" }));
    await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1000); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
    for (let i = 0; i < 4; i++) { await hide(p, true); await p.clock.setSystemTime(await p.evaluate(() => Date.now() + 60000)); await hide(p, false); await p.waitForTimeout(700); }
    const r = (s.ctl.rpc || []).filter((f) => /^ruqya_hist_patients/.test(f)).length; check(r <= 2, "no endless reading: " + r);
  } finally { await s.close(); }
};
