// 19.12 (owner 21:35, screenshot of a cancelled booking with «Yazdı: Nərmin, 13 dekabr»): «справа надо показывать ещё и
// дату отмены — Ləğv etdi: (имя и дата). И не только в списке отменённых — во всех карточках отменённых».
// The server stamps appts.cancelled_by / cancelled_at (ruqya_cancel_mark, sql/2026-12-19-cancel-who.sql; tests/lib.js
// emulates it). Shown: the «Ləğv olunanlar» card, the booking window, the day list, the patient card's history.
const { open, check, seed, uuid, OWNER, AGENT, R1 } = require("../lib");
const T = "2026-12-19T17:30:00Z";   // Sat 21:30 Baku
const row = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-18", time: "18:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: "2026-12-13T08:00:00Z", updated_at: "2026-12-18T13:40:00Z" }, o);
const txt = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.replace(/\s+/g, " ")).join(" | "), sel);

module.exports = async () => {
  {
    const db = seed();
    db.appts.push(
      row({ name: "Natiq Ləğv", phone: "055 233 03 15", cancelled_by: OWNER, cancelled_at: "2026-12-18T13:40:00Z" }),
      row({ name: "Gəlməyən Pasiyent", phone: "055 233 03 16", time: "12:00", status: "noshow", cancelled_by: AGENT, cancelled_at: "2026-12-18T10:05:00Z" }),
      row({ name: "Köhnə Ləğv", phone: "055 233 03 17", time: "14:00" }),   // cancelled before the log: no line
    );
    const s = await open(AGENT, { db, clock: T, viewport: { width: 360, height: 800 } });
    try {
      const p = s.page;
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500);
      const cards = await txt(p, "#plist .card");
      check(/Natiq Ləğv[^|]*Ləğv etdi: Admin, 18 dekabr, 17:40/.test(cards), "list card: who and when cancelled: " + cards);
      check(/Gəlməyən Pasiyent[^|]*«Gəlmədi» qeyd etdi: Nurlana, 18 dekabr, 14:05/.test(cards), "list card: who marked «Gəlmədi»: " + cards);
      check(/Köhnə Ləğv/.test(cards) && !/Köhnə Ləğv[^|]*(Ləğv etdi|qeyd etdi)/.test(cards), "no line when the server has no record: " + cards);
      // the line sits under «Yazdı: …», on its own line, inside the card (no sideways scroll at 360 px)
      const geo = await p.evaluate(() => { const c = [...document.querySelectorAll("#plist .card")].find((x) => /Natiq/.test(x.textContent)); const w = c.querySelector(".cxwho"), y = c.querySelector(".who span.num"); return w && y && w.getBoundingClientRect().top >= y.getBoundingClientRect().bottom - 1 && w.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1 && document.documentElement.scrollWidth <= 361; });
      check(geo, "its own line under «Yazdı», inside the card");
      // the booking window
      await p.click("#plist >> text=Natiq Ləğv"); await p.waitForSelector("#sheet .cxwho");
      const sh = await txt(p, "#sheet");
      check(/Yazdı: Nurlana, 13 dekabr/.test(sh) && /Ləğv etdi: Admin, 18 dekabr, 17:40/.test(sh), "booking window: " + sh.slice(-200));
      // the patient card's history
      await p.click('#sheet [data-act="patient"]'); await p.waitForTimeout(600);
      const pv = await txt(p, "#sheet .pvisit");
      check(/Ləğv etdi: Admin, 18 dekabr, 17:40/.test(pv), "patient history: " + pv);
      await p.click('[data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
    } finally { await s.close(); }
  }
  // cancelling now stamps the person and the time; taking it back clears it
  {
    const db = seed();
    db.appts[0].date = "2026-12-19"; db.appts[0].time = "22:00"; db.appts[0].created_by = AGENT;
    const s = await open(AGENT, { db, clock: T, viewport: { width: 360, height: 800 } });
    try {
      const p = s.page;
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click("#cal >> text=Test Pasiyent"); await p.waitForSelector('#sheet [data-act="cancel-appt"]');
      await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('[data-act="cancel-appt"]'); await p.waitForTimeout(1500);
      const r = db.appts[0];
      check(r.status === "cancel" && r.cancelled_by === AGENT && Math.abs(Date.parse(r.cancelled_at) - Date.now()) < 10 * 60e3, "the server stamped who and when: " + JSON.stringify([r.status, r.cancelled_by, r.cancelled_at]));
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(800);
      const bt = new Date(Date.parse(r.cancelled_at) + 4 * 3600e3), hm = String(bt.getUTCHours()).padStart(2, "0") + ":" + String(bt.getUTCMinutes()).padStart(2, "0");   // the phone's own stamp (pinned clock) or the server's (Baku time)
      check(new RegExp("Test Pasiyent[^|]*Ləğv etdi: Nurlana, 19 dekabr, (21:30|" + hm + ")").test(await txt(p, "#plist .card")), "the new cancellation shows at once: " + await txt(p, "#plist .card"));
      await p.click('#plist [data-act="status"][data-st="wait"]'); await p.waitForTimeout(1500);
      check(r.status === "wait" && r.cancelled_by == null && r.cancelled_at == null, "taken back: cleared: " + JSON.stringify([r.status, r.cancelled_by, r.cancelled_at]));
    } finally { await s.close(); }
  }
  // Russian
  {
    const db = seed();
    db.appts.push(row({ name: "Natiq", phone: "055 233 03 15", cancelled_by: OWNER, cancelled_at: "2026-12-18T13:40:00Z" }));
    const s = await open(OWNER, { db, clock: T, lang: "ru" });
    try {
      const p = s.page;
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500);
      check(/Отменил\(а\): Admin, 18 /.test(await txt(p, "#plist .card")), "ru: " + await txt(p, "#plist .card"));
    } finally { await s.close(); }
  }
};
