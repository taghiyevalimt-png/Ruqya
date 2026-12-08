// 08.12 (owner, queue item 9): one tap instead of two + «Geri al». Cancelling a booking, deleting a booking (list and
// card), deleting a break (one or a group) and taking a specialist off the list happen on the first tap, with «↶ Geri
// al» at the bottom for 5 s (before: the button said «… — bir də basın» and needed a second tap). A delete reaches the
// server only after those 5 s (a group of breaks still in one request); «Geri al» puts everything back.
const { open, check, OWNER, seed, uuid, R1, R2, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString(), t = bakuToday();
  const mk = (time, name, status) => { const id = uuid(); db.appts.push({ id, reader_id: R1, date: t, time, duration: 60, name, phone: "050 " + time.replace(":", "") + " 00 00", price: 0, share: 0, status, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: now, updated_at: now }); return id; };
  db.appts = [];
  const a1 = mk("18:00", "Birinci Ləğv", "wait"), a2 = mk("19:00", "İkinci Sil", "cancel"), a3 = mk("20:00", "Üçüncü Kart", "wait");
  for (const rid of [R1, R2]) db.breaks.push({ id: uuid(), title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: rid, days: null, date_from: null, date_to: null, created_at: now });
  const s = await open(OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    const dels = []; p.on("request", (r) => { if (r.method() === "DELETE") dels.push(r.url()); });
    const undoOn = () => p.evaluate(() => { const u = document.getElementById("undo"); return !!u && u.className === "on" ? u.textContent : ""; });
    const row = (id) => s.db.appts.find((x) => x.id === id);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(600);
    // cancel: one tap
    await p.click('#main [data-act="cancel-appt"][data-id="' + a1 + '"]'); await p.waitForTimeout(700);
    check(row(a1).status === "cancel", "one tap cancels: " + row(a1).status);
    check(/Geri al/.test(await undoOn()), "«Geri al» shown");
    check(!(await p.locator("text=bir də basın").count()), "no «bir də basın» anywhere");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(700);
    check(row(a1).status === "wait", "«Geri al» brings the booking back: " + row(a1).status);
    // delete from the list: one tap, «Geri al» → nothing deleted
    await p.click('#main [data-act="del-row"][data-id="' + a2 + '"]'); await p.waitForTimeout(500);
    check(!(await p.locator("#main >> text=İkinci Sil").count()), "one tap: the row is gone from the list");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500);
    check(await p.locator("#main >> text=İkinci Sil").count() > 0, "«Geri al»: back in the list");
    await p.waitForTimeout(5500);
    check(row(a2) && !dels.length, "nothing sent to the server after «Geri al»: " + dels.length);
    // delete from the card: one tap; after 5 s it reaches the server
    await p.click('#main [data-act="view-appt"][data-id="' + a3 + '"]').catch(async () => { await p.click("#main >> text=Üçüncü Kart"); });
    await p.locator('#sheet [data-act="del-appt"]').waitFor(); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(600);
    check(!(await p.locator("#sheet:not([hidden]) [data-act='del-appt']").count()), "one tap: the card closes");
    check(row(a3) && /Geri al/.test(await undoOn()), "not yet on the server, «Geri al» shown");
    await p.waitForTimeout(5600);
    check(!row(a3) && dels.length === 1, "after 5 s: deleted on the server: " + dels.length);
    // a group of breaks: one tap; «Geri al» → both back; again → one request after 5 s
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300);
    const del = async () => { await p.click('[data-act="brk-open"]:has-text("Namaz")'); await p.locator('#sheet button.danger[data-act="del-breaks"]').waitFor(); await p.click('#sheet button.danger[data-act="del-breaks"]'); await p.waitForTimeout(500); };
    await del();
    check(!(await p.locator('[data-act="brk-open"]:has-text("Namaz")').count()), "one tap: the breaks are gone");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500);
    check(await p.locator('[data-act="brk-open"]:has-text("Namaz")').count() > 0, "«Geri al»: the breaks are back");
    const d0 = dels.length; await del(); await p.waitForTimeout(5600);
    const bd = dels.slice(d0).filter((u) => /\/breaks/.test(u));
    check(bd.length === 1 && s.db.breaks.length === 0, "after 5 s: both deleted in one request: " + bd.length + " / " + s.db.breaks.length);
    // a specialist off the list: one tap, «Geri al» → back
    await p.click('#top [data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(300);
    await p.click('[data-act="edit-reader"] >> nth=0'); await p.locator('#sheet [data-act="del-reader"]').waitFor();
    await p.click('#sheet [data-act="del-reader"]'); await p.waitForTimeout(600);
    const r1 = s.db.readers.find((x) => x.id === R1);
    check(r1.archived === true && /Geri al/.test(await undoOn()), "one tap: the specialist is off the list, «Geri al» shown");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(700);
    check(r1.archived === false || s.db.readers.find((x) => x.id === R1).archived === false, "«Geri al»: the specialist is back");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
