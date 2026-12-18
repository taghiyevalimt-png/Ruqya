// 18.12 (round 7, review of round 6):
// 1) sureKeep/sureBack (armed «bir də basın» buttons survive a redraw) took every [data-sure] — also a button whose
//    arming was spent (contacts-all sets data-sure="" after the import). A redraw (a change from another phone) armed it
//    again: the next single tap imported all contacts once more without the confirmation.
// 2) a hand correction in Statistika (st-edit-save / reset) closed the window without drawing the screen: the typed
//    number came only with the live line's echo or the next drawing (no echo on a phone whose live line is down).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), now = new Date().toISOString();
  db.appts.push({ id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-3), time: "10:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", name: "Kontakt Adam", phone: "050 200 00 05", created_by: L.AGENT, created_at: now, updated_at: now });
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-18T09:00:00Z",
    init: [() => { window.__c = []; window.RuqyaApp = { setWidgetData: () => {}, setLook: () => {}, version: () => 6, importContacts: (j) => { window.__c.push(j); return true; } }; }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 1)
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
    await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(900); await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(500);
    const n1 = await p.evaluate(() => window.__c.length);
    check(n1 === 1, "1) two taps: one import: " + n1);
    // another phone writes a booking: the list is drawn again
    const r = { id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-2), time: "11:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", name: "Yeni Adam", phone: "050 200 00 06", created_by: L.AGENT, created_at: now, updated_at: now };
    db.appts.push(r); s.ctl.rt("INSERT", "appts", r); await p.waitForTimeout(1500);
    const armed = await p.evaluate(() => { const b = document.querySelector('[data-act="contacts-all"]'); return b ? [b.dataset.sure || "", b.textContent] : null; });
    check(armed && !armed[0], "1) after a redraw the spent button is not armed again: " + JSON.stringify(armed));
    await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(500);
    const n2 = await p.evaluate(() => window.__c.length);
    check(n2 === 1, "1) one tap after the redraw asks again, no second import: " + n2);
    // 2) (the minute stands still: a new minute would draw the screen anyway)
    await p.clock.setFixedTime(new Date("2026-12-18T09:00:40Z"));
    await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(500);
    const cell = '[data-st="big-cweek"] [data-act="st-edit"][data-id="' + L.AGENT + '"][data-col="a"]';
    await p.click(cell); await p.locator("#se-v").waitFor(); await p.fill("#se-v", "7"); await p.click('[data-act="st-edit-save"]'); await p.waitForTimeout(1200);
    const t1 = (await p.$eval(cell, (e) => e.textContent)).trim();
    check(t1 === "7", "2) the new correction is shown: " + t1);
    await p.click(cell); await p.locator("#se-v").waitFor(); await p.fill("#se-v", "9"); await p.click('[data-act="st-edit-save"]'); await p.waitForTimeout(1200);
    const t2 = (await p.$eval(cell, (e) => e.textContent)).trim();
    check(t2 === "9", "2) a changed correction is shown at once: " + t2 + " (db " + JSON.stringify(db.stat_edits.map((x) => x.value)) + ")");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
