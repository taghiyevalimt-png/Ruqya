// 18.12 (round 4, booking flows on a phone): a double tap (a bouncing finger, an old phone that answers late) is one
// touch, but four booking buttons took it as two:
// 1) «Yaz» / «Yadda saxla» showed a warning (this number already has a booking, the specialist does not work then, another
//    patient typed over this one) and the second tap of the same touch saved anyway — the warning was never read;
// 2) ✅ (a reminder of a cancelled booking) went on and off at once;
// 3) «Rezervi uzat» extended the reserve twice (+6 days instead of +3);
// 4) «Geri qaytar» warned «this number already has a booking» and the second tap of the same touch brought it back anyway.
// A second, deliberate tap (after a moment) still works everywhere.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const tm = L.bakuToday(1), iso = (ms) => new Date(ms).toISOString(), past = iso(Date.now() - 5 * 864e5);
  const db = L.seed();
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: tm, duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: past, updated_at: past }, o); db.appts.push(r); return r; };
  mk({ time: "11:00", name: "Var Olan", phone: "050 555 44 33" });
  const back = mk({ time: "16:00", name: "Qaytarilan", phone: "050 555 44 33", status: "cancel", reader_id: L.R2 });
  const cx = mk({ time: "15:00", name: "Legvli", phone: "050 222 33 44", status: "cancel", date: L.bakuToday(2) });
  const ho = mk({ time: "12:00", name: "Rezervli", phone: "050 999 88 77", status: "hold", hold_until: iso(Date.now() + 864e5), date: L.bakuToday(12) });
  const s = await L.open(L.AGENT, { db, viewport: { width: 360, height: 640 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    // 1) duplicate number: a double tap shows the warning and saves nothing; a later tap saves
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    await p.fill("#f-line", "Yeni Adam 050 555 44 33 sabah 14:00 İlkin"); await p.waitForTimeout(300);
    const n0 = s.db.appts.length;
    await p.dblclick('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(s.db.appts.length === n0 && /artıq qəbul var/.test(await err()), "1) a double tap on «Yaz» does not pass the duplicate-number warning: " + (s.db.appts.length - n0) + " written, «" + (await err()) + "»");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(s.db.appts.length === n0 + 1, "1) a deliberate second tap still writes it");
    // 2) ✅ double tap
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500);
    await p.click('#plist .card:has-text("Legvli") [data-act="view-appt"]'); await p.waitForTimeout(500);
    await p.dblclick('#sheet [data-act="follow"][data-n="1"]'); await p.waitForTimeout(900);
    const f1 = s.db.appts.find((a) => a.id === cx.id).follow;
    check(f1 === 1, "2) a double tap on ✅ leaves it on: follow=" + f1);
    await p.click('#sheet [data-act="follow"][data-n="1"]'); await p.waitForTimeout(700);
    check(s.db.appts.find((a) => a.id === cx.id).follow === 0, "2) a deliberate tap takes it off");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    // 4) «Geri qaytar» with a booking ahead on that number
    await p.click('#plist .card:has-text("Qaytarilan") [data-act="view-appt"]'); await p.waitForTimeout(500);
    await p.dblclick('#sheet [data-act="status"]'); await p.waitForTimeout(900);
    check(s.db.appts.find((a) => a.id === back.id).status === "cancel", "4) a double tap on «Geri qaytar» does not pass «this number already has a booking»");
    await p.click('#sheet [data-act="status"]'); await p.waitForTimeout(900);
    check(s.db.appts.find((a) => a.id === back.id).status === "wait", "4) a deliberate second tap brings it back");
    await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(400);
    // 3) «Rezervi uzat» double tap: +3 days once
    await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(500);
    await p.click('#plist [data-act="view-appt"]'); await p.waitForTimeout(500);
    const h0 = Date.parse(s.db.appts.find((a) => a.id === ho.id).hold_until);
    await p.dblclick('#sheet [data-act="hold-more"]'); await p.waitForTimeout(900);
    const dd = (Date.parse(s.db.appts.find((a) => a.id === ho.id).hold_until) - h0) / 864e5;
    check(Math.abs(dd - 3) < 0.01, "3) a double tap on «Rezervi uzat» extends it once: +" + dd.toFixed(2) + " days");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
