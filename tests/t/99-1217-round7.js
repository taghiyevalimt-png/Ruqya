// 17.12 (seven-way bug hunt: helpers on admin, patient texts / phone, Android, files) — the client fixes:
// 1) «Dəyiş» on a Hicama/Masaj booking closed untouched became an «unsaved booking» draft (the form's original had no
//    service), and every save re-sent the service;
// 2) «Geri al» after cancelling a «Satış edildi» booking turned it into a live booking (status wait);
// 3) a «Satış edildi» booking still offered «Təsdiq» (WhatsApp reminder for a time that is free) and «Təsdiq aldı»;
// 4) the form's error stood off screen under «Yadda saxla» (the tap looked like nothing happened);
// 5) two numbers in the phone field («050 … / 055 …») were glued into one WhatsApp / tel number;
// 6) the reminder for a job-title specialist: «psixoloqun psixoloq seansına» / «həkimun»;
// 7) the journal: weekday names in Azerbaijani in ru, «24:00», skipped days as a raw list;
// 8) a specialist taken off the list can be brought back (admin);
// 9) the widget gets a reserve as "h" with its end (never ticked ✓).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const tm = L.bakuToday(1), iso = (ms) => new Date(ms).toISOString(), past = iso(Date.now() - 5 * 864e5);
  const db = L.seed();
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: tm, duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: past, updated_at: past }, o); db.appts.push(r); return r; };
  mk({ time: "10:00", name: "HicamaPat", phone: "050 222 33 41", service: "Hicama" });
  const sold = mk({ time: "15:00", name: "Satilmis", phone: "050 222 33 44", status: "cancel", follow: 3 });
  mk({ time: "17:00", name: "İkiNomre", phone: "050 123 45 67 / 055 765 43 21" });
  mk({ time: "12:00", name: "Rezervli", phone: "050 999 88 77", status: "hold", hold_until: iso(Date.now() + 2 * 864e5), date: L.bakuToday(5) });
  db.audit_log = [{ id: 1, at: iso(Date.now() - 60000), uid: L.OWNER, tbl: "app_settings", op: "UPDATE", row_id: "work", old: { id: "work", value: { r: {} } }, new: { id: "work", value: { r: { [L.R1]: { 1: ["10:00", "24:00"] } } } } },
    { id: 2, at: iso(Date.now() - 120000), uid: L.OWNER, tbl: "breaks", op: "UPDATE", row_id: L.uuid(), old: { id: "b", title: "Nahar", start_time: "13:00", end_time: "14:00", skip: [] }, new: { id: "b", title: "Nahar", start_time: "13:00", end_time: "14:00", skip: [L.bakuToday(3)] } }];
  db.readers.push({ id: "b0000000-0000-4000-8000-0000000000fe", name: "Psixoloq", price: 0, share: 0, archived: false, created_at: past, color: null });
  mk({ time: "11:00", name: "PsixPat", phone: "050 444 55 66", service: "Psixoloq", reader_id: "b0000000-0000-4000-8000-0000000000fe" });
  db.readers.push({ id: "b0000000-0000-4000-8000-0000000000ff", name: "Köhnə Mütəxəssis", price: 0, share: 0, archived: true, created_at: past, color: null });
  const s = await L.open(L.OWNER, { db, lang: "ru", viewport: { width: 390, height: 844 }, init: [() => { window.__w = []; window.RuqyaApp = { setWidgetData: (j) => window.__w.push(j), setLook: () => {}, version: () => 6 }; }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 9) widget
    await p.waitForFunction(() => window.__w.length > 0, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400);
    const wi = await p.evaluate((d) => { const j = JSON.parse(window.__w[window.__w.length - 1] || "{}"); return ((j.d || {})[d] || [])[0]; }, L.bakuToday(5));
    check(wi && wi[2] === "h" && wi[6] > Date.now(), "the widget gets a reserve as «h» with its end: " + JSON.stringify(wi));
    // 1) untouched Hicama edit
    await L.goDay(p, tm); await p.waitForTimeout(300);
    await p.evaluate(() => localStorage.removeItem("ruqya.draft.v1"));
    await p.click('#cal .ev:has-text("HicamaPat")'); await p.waitForTimeout(400); await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500);
    check(!(await p.evaluate(() => localStorage.getItem("ruqya.draft.v1"))), "1) an untouched Hicama form leaves no draft");
    s.ctl.log.length = 0;
    await p.click('#cal .ev:has-text("HicamaPat")'); await p.waitForTimeout(400); await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
    check(!s.ctl.log.some((l) => /^PATCH/.test(l)), "1) an untouched save sends nothing: " + s.ctl.log.filter((l) => !/^GET|^HEAD/.test(l)).join(" | "));
    await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
    // 5) two numbers
    await p.click('#cal .ev:has-text("İkiNomre")'); await p.waitForTimeout(400);
    const links = await p.evaluate(() => [...document.querySelectorAll("#sheet a[href]")].map((a) => a.getAttribute("href")).join(" "));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    check(/wa\.me\/994501234567(\?|$| )/.test(links) && /tel:0501234567( |$)/.test(links) && !/05576543/.test(links), "5) the first of two numbers: " + (links.match(/(wa\.me\/\d+|tel:[\d+]+)/g) || []).join(" "));
    // 3) sold: no Təsdiq
    // 19.12 (owner 18:26): «Satış edildi» is no longer in «Ləğv olunanlar» — opened from the calendar
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500);
    check(!(await p.locator('#plist .card:has-text("Satilmis")').count()), "3) the sold booking is not in «Ləğv olunanlar»");
    await p.click('#tabs [data-tab="day"]'); await L.goDay(p, tm); await p.waitForTimeout(300);
    await p.click('#cal .ev:has-text("Satilmis")'); await p.waitForTimeout(400);
    const sh = await p.evaluate(() => document.getElementById("sheet").innerHTML);
    check(!/data-act="conf"/.test(sh) && !/text=[^"]*(%D0%BF%D0%BE%D0%B4%D1%82%D0%B2%D0%B5%D1%80%D0%B4|t%C9%99sdiq)/i.test(sh), "3) a «Satış edildi» booking offers no «Təsdiq»");
    // 2) cancel then undo: stays a sold (cancel) row
    await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(600); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(800);
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(1200);
    const r = s.db.appts.find((a) => a.id === sold.id);
    check(r.status === "cancel" && r.follow === 3, "2) «Geri al» brings back «Satış edildi», not a live booking: " + r.status + "/" + r.follow);
    // 4) the form's error is on screen
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    await p.click("#fab"); await p.locator("#f-name").waitFor(); await p.fill("#f-name", "Yalnız Ad"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
    const vis = await p.evaluate(() => { const e = document.getElementById("f-err"), b = document.querySelector("#sheet .sticky-save"); if (!e || e.hidden) return "hidden"; const r = e.getBoundingClientRect(), bt = b ? b.getBoundingClientRect().top : innerHeight; return r.top >= 0 && r.bottom <= bt + 2 ? "ok" : "off " + Math.round(r.top) + "/" + Math.round(bt); });
    check(vis === "ok", "4) the form's error is visible above «Yadda saxla»: " + vis);
    await p.click('#sheet [data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
    // 6) reminder for a job title
    // (ru texts say «сеанс психолога»; the az one is checked in 99-1217-round7 az below)
    // 7) journal in ru
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
    await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor({ timeout: 5000 }); await p.waitForTimeout(400);
    const j = await p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" || "));
    check(/Пн 10:00–00:00/.test(j) && !/B\.e|24:00/.test(j), "7) the work schedule in ru, 00:00: " + j.slice(0, 200));
    check(!/\["\d{4}-/.test(j), "7) skipped days as dates, not a raw list: " + j.slice(0, 300));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // 8) bring back an archived specialist
    await p.click('#top [data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(300);
    await p.click('#main [data-act="unarch-reader"]'); await p.waitForTimeout(800);
    const ar = s.db.readers.find((x) => x.name === "Köhnə Mütəxəssis");
    check(ar && ar.archived === false, "8) a specialist taken off the list is back");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // 6) the az reminder for a job-title specialist
  const s2 = await L.open(L.OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await L.goDay(p, tm); await p.waitForTimeout(300);
    await p.click('#cal .ev:has-text("PsixPat")'); await p.waitForTimeout(400);
    const t = await p.evaluate(() => [...document.querySelectorAll("#sheet a[href*='wa.me']")].map((a) => decodeURIComponent((a.getAttribute("href").split("text=")[1] || ""))).join(" | "));
    check(/psixoloqun seansına/.test(t) && !/psixoloqun psixoloq/.test(t), "6) the job is said once: " + t);
  } finally { await s2.close(); }
};
