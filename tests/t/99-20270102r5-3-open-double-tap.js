// 02.01.2027: a double tap on a booking: the window opened under the finger and the second touch pressed what came there — «Təsdiq aldı»
// ticked though nobody confirmed, or the patient was called. One double tap opens the window, nothing more; a later tap counts.
const { open, check, seed, uuid, R1, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20", z = db.appts[0];
  // the column is full all day: whatever button of the window is taken, a booking stands under it
  db.appts = [8, 10, 12, 14, 16, 18, 20, 22].map((h, i) => Object.assign({}, z, { id: uuid(), date: day, time: String(h).padStart(2, "0") + ":00", duration: 120, place: "onlayn", name: "Pasiyent " + i, phone: "050 234 56 7" + i, created_by: AGENT, confirmed: false, settled: false }));
  const s = await open(AGENT, { db, clock: day + "T03:30:00Z", viewport: { width: 390, height: 760 } });
  try {
    const p = s.page, bad = []; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(800);
    await p.evaluate(() => { window.called = 0; document.addEventListener("click", (e) => { if (e.target.closest('a[href^="tel:"]')) { if (!e.defaultPrevented) window.called++; e.preventDefault(); } }); });
    const shut = async () => { await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c && !document.getElementById("overlay").hidden) c.click(); }); await p.waitForTimeout(900); };
    for (const q of ['[data-act="conf"]', 'a[href^="tel:"]']) {
      await p.evaluate(() => document.querySelector("#cal .ev").click()); await p.locator("#sheet " + q).first().waitFor();
      for (let y = -1, n = 0; n < 60; n++) { const b = await p.locator("#sheet " + q).first().boundingBox(); if (b && b.y === y && y < 700) break; y = b ? b.y : -1; await p.waitForTimeout(250); }   // the window has slid in
      const at = await p.evaluate((q) => { const e = document.querySelector("#sheet " + q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q); check(at, "the window has " + q); await shut();
      const on = await p.evaluate(([x, y]) => { const t = document.elementFromPoint(x, y), e = t && t.closest("#cal .ev"); return e ? e.dataset.id : ""; }, at); check(on, "a booking stands under " + q + " " + at);
      await p.evaluate(([x, y, q]) => new Promise((res) => { const t0 = performance.now(), hit = (d) => { const ev = new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperty(ev, "timeStamp", { value: t0 + d }); document.elementFromPoint(x, y).dispatchEvent(ev); }; hit(0); let n = 0; const w = () => { const t = document.elementFromPoint(x, y); if (++n < 80 && !(t && t.closest("#sheet " + q))) return setTimeout(w, 40); hit(300); res(); }; setTimeout(w, 40);   /* a busy computer draws the window later than a phone: the touch keeps its own time */ }), at.concat(q));
      await p.waitForTimeout(900); const a = db.appts.find((x) => x.id === on), called = await p.evaluate(() => { const n = window.called; window.called = 0; return n; });
      if (a.confirmed) bad.push("«Təsdiq aldı» ticked"); if (called) bad.push("the patient was called");
      if (await p.evaluate(() => document.getElementById("overlay").hidden)) bad.push("the window is not open (" + q + ")");
      if (q === '[data-act="conf"]' && !a.confirmed) { await p.click("#sheet " + q); await p.waitForTimeout(700); check(a.confirmed || db.appts.find((x) => x.id === on).confirmed, "a tap a moment later ticks it"); }
      await shut(); }
    check(!bad.length, "the second touch pressed a button of the window: " + bad.join("; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
