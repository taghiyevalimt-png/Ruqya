// 13.12 (owner: «Амина берёт подтверждение от пациентов, потом эти галочки удаляются сами»).
// 1) a double tap on «Təsdiq aldı» took the tick back at once (the journal: Nərmin 17:56:34 on, 17:56:35 off);
// 2) in «Təsdiq» the confirmed card moves down at once, the next card slides under the finger: a quick second tap
//    confirmed (or un-confirmed) another patient;
// 3) a tick the server did not save stayed on the screen until the next reload (no rollback) — now it goes back at once.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), tm = L.bakuToday(1), iso = (ms) => new Date(ms).toISOString();
  const db = L.seed(); db.appts = [];
  const mk = (name, time) => db.appts.push({ id: L.uuid(), reader_id: L.R2, date: tm, time, duration: 60, name, phone: "050 111 22 3" + time.slice(1, 2), price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: iso(Date.now() - 864e5), updated_at: iso(Date.now() - 864e5) });
  mk("Birinci", "10:00"); mk("İkinci", "11:30"); mk("Üçüncü", "13:00");
  const s = await L.open(L.AGENT, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="conf"]'); await p.waitForTimeout(400);
    const conf = (n) => s.db.appts.find((a) => a.name === n).confirmed;
    // 2) two quick taps at the same place: the first card's button, then whatever is there now
    const b = await p.locator('#plist .card:has-text("Birinci") [data-act="conf"]').boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(120);
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(1500);
    check(conf("Birinci") === true && conf("İkinci") === false, "a quick second tap does not confirm the card that slid under the finger: " + JSON.stringify([conf("Birinci"), conf("İkinci")]));
    // 1) a double tap on one tick (the card of the booking: the button stays in place)
    await p.click('#plist .card:has-text("Üçüncü") [data-act="view-appt"]'); await p.waitForTimeout(400);
    await p.dblclick('#sheet [data-act="conf"]'); await p.waitForTimeout(1500);
    check(conf("Üçüncü") === true, "a double tap leaves the tick on: " + conf("Üçüncü"));
    // a real second tap later takes it back
    await p.click('#sheet [data-act="conf"]'); await p.waitForTimeout(1200);
    check(conf("Üçüncü") === false, "a later tap takes it back");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // 3) the server refuses: the tick goes back at once and the person is told
    s.ctl.failWrite = "net";
    await p.click('#plist .card:has-text("İkinci") [data-act="conf"]'); await p.waitForTimeout(1500);
    s.ctl.failWrite = null;
    const on = await p.evaluate(() => { const c = [...document.querySelectorAll("#plist .card")].find((x) => /İkinci/.test(x.textContent)); return c ? !!c.querySelector('[data-act="conf"].on') : null; });
    check(on === false && conf("İkinci") === false, "a tick that was not saved does not stay on the screen: " + on);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
