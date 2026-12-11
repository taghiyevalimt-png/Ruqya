// 11.12 (bug hunt after «Rezerv»): the loose ends found in it.
// 1) a reserve that runs out frees its time in the calendar in that minute (it stayed drawn until something changed);
// 2) «Geri qaytar» of a «Gəlmədi» onto a time taken meanwhile is stopped (only «Ləğv» was checked; the server refuses it);
// 3) moving a run-out reserve says what to do (the server refused it with a raw error);
// 4) a new booking for a number with a standing reserve warns («convert that reserve»), it was silent;
// 5) the Excel file reads booked_at (its «Yazdı» = the screen's for a converted reserve);
// 7) a specialist's card counts a standing reserve among what is ahead (a break over it warns too);
// 6) the change journal says «Rezerv yazdı» / «Rezervi qəbula çevirdi» / «Rezervi ləğv etdi», hold_until readable.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const db = L.seed(); db.appts = [];
  const now = +new Date(t + "T06:00:00Z");
  const row = (o) => Object.assign({ id: L.uuid(), reader_id: L.R2, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.OWNER, created_at: new Date(now - 86400000).toISOString(), updated_at: new Date(now - 86400000).toISOString() }, o);
  db.appts.push(row({ date: day(3), time: "12:00", name: "Qısa Rezerv", phone: "050 111 22 33", status: "hold", hold_until: new Date(now + 120000).toISOString() }));
  db.appts.push(row({ date: day(2), time: "10:00", name: "Gəlməyən Pasiyent", phone: "050 222 33 44", status: "noshow" }));
  db.appts.push(row({ date: day(2), time: "10:00", name: "Yeni Pasiyent", phone: "050 333 44 55", status: "wait" }));
  db.appts.push(row({ date: day(4), time: "15:00", name: "Köhnə Rezerv", phone: "050 444 55 66", status: "hold", hold_until: new Date(now - 3600000).toISOString() }));
  db.appts.push(row({ date: day(6), time: "11:00", name: "Telefon Rezerv", phone: "050 777 11 22", status: "hold", hold_until: new Date(now + 2 * 86400000).toISOString() }));
  const at = (m) => new Date(now - m * 60000).toISOString(), fut = new Date(now + 86400000).toISOString(), fut2 = new Date(now + 2 * 86400000).toISOString();
  const base = { name: "Jurnal Rezerv", date: day(5), time: "12:00", reader_id: L.R2 };
  db.audit_log = [
    { id: 4, at: at(1), uid: L.OWNER, tbl: "appts", op: "UPDATE", row_id: L.uuid(), old: Object.assign({ status: "hold", hold_until: fut }, base), new: Object.assign({ status: "hold", hold_until: fut2 }, base) },
    { id: 3, at: at(2), uid: L.OWNER, tbl: "appts", op: "UPDATE", row_id: L.uuid(), old: Object.assign({ status: "hold", hold_until: fut }, base), new: Object.assign({ status: "hold", hold_until: at(2.01) }, base) },
    { id: 2, at: at(3), uid: L.OWNER, tbl: "appts", op: "UPDATE", row_id: L.uuid(), old: Object.assign({ status: "hold", hold_until: fut, booked_at: null }, base), new: Object.assign({ status: "wait", hold_until: fut, booked_at: at(3) }, base) },
    { id: 1, at: at(4), uid: L.OWNER, tbl: "appts", op: "INSERT", row_id: L.uuid(), old: null, new: Object.assign({ status: "hold", hold_until: fut, booked_at: null }, base) },
  ];
  const s = await L.open(L.OWNER, { db, clock: t + "T06:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    // 1) the short reserve on its day
    await L.goDay(p, day(3)); await p.waitForTimeout(400);
    const evs = () => p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent));
    check((await evs()).some((x) => /Qısa Rezerv/.test(x)), "the standing reserve is drawn: " + JSON.stringify(await evs()));
    for (let i = 0; i < 4; i++) { await p.clock.fastForward(61000); await p.waitForTimeout(150); }
    const after = await evs();
    check(!after.some((x) => /Qısa Rezerv/.test(x)), "it is gone from the calendar in the minute it runs out (no data change): " + JSON.stringify(after));
    // 2) «Geri qaytar» of a «Gəlmədi» onto a taken time
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
    await p.click('#main .psrow [data-id="cancel"]'); await p.waitForTimeout(500);
    await p.click('#plist .card:has-text("Gəlməyən Pasiyent") [data-act="status"]'); await p.waitForTimeout(600);
    const gp = s.db.appts.find((a) => a.name === "Gəlməyən Pasiyent");
    const msg = await p.evaluate(() => document.body.textContent);
    check(gp.status === "noshow" && /Geri qaytarmaq olmur/.test(msg), "«Gəlmədi» is not brought back onto a time taken meanwhile: " + gp.status);
    // 3) moving a run-out reserve
    await p.click('#main .psrow [data-id="hold"]'); await p.waitForTimeout(500);
    await p.click('#plist .card.hold:has-text("Köhnə Rezerv") [data-act="view-appt"]'); await p.waitForTimeout(500);
    await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(500);
    await p.fill("#f-time", "16:00"); await p.dispatchEvent("#f-time", "change"); await p.waitForTimeout(100);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500);
    const e3 = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/Rezervin vaxtı bitib/.test(e3) && s.db.appts.find((a) => a.name === "Köhnə Rezerv").time.slice(0, 5) === "15:00", "a run-out reserve: «convert first, then move»: " + e3);
    await p.click('#sheet [data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
    // 4) a new booking for the reserve's number
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); await p.click("#fab"); await p.locator("#f-line").waitFor();
    await p.fill("#f-line", "Telefon Rezerv 050 777 11 22 " + +day(8).slice(8, 10) + "." + day(8).slice(5, 7) + " 14:00 Əli"); await p.waitForTimeout(200);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400);
    const e4 = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/artıq rezerv var/.test(e4), "a number with a standing reserve: warned: " + e4);
    await p.click('#sheet [data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
    // 5) Excel: the rows are read with booked_at
    await p.click('#tabs [data-tab="stats"]'); await p.click('[data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(300);
    s.ctl.log.length = 0; await p.click('[data-act="xls"]'); await p.waitForSelector("a[download]", { timeout: 15000 });
    const q = s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts/.test(l));
    check(q.length && q.every((l) => /booked_at/.test(l)), "the Excel file reads booked_at: " + q.join(" | "));
    await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
    // 7) a specialist's card warns of what is ahead of him — a standing reserve too (a booking + a reserve = 2)
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
    await p.click('#main [data-act="edit-reader"][data-id="' + L.R2 + '"]'); await p.waitForTimeout(400);
    const rh = await p.textContent("#sheet");
    check(/qarşıda 2 qəbulu var/.test(rh), "the specialist's card counts the reserve ahead: " + (rh.match(/qarşıda \d+ qəbulu/) || [""])[0]);
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // 6) the journal
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250);
    await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
    await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor({ timeout: 5000 }); await p.waitForTimeout(400);
    const j = await p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
    const has = (re) => j.some((x) => re.test(x));
    check(has(/Rezerv yazdı/) && has(/Rezervi qəbula çevirdi/) && has(/Rezervi ləğv etdi/) && has(/Rezervin müddətini dəyişdi/) && !j.some((x) => /booked_at|hold_until|T\d\d:\d\d:\d\d|seçilməyib/.test(x)), "the journal says what was done with a reserve: " + JSON.stringify(j));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
