// 19.12 (round 10, owner 18:26): «Satış edildi» (✅✅✅) is no cancellation — pressing it on a «Ləğv» takes the booking out
// of «Ləğv olunanlar». The app says so right away («Satış edildi: qəbul «Ləğv olunanlar»dan çıxdı, Statistikada «Uğurlu»
// sayılır») with «Geri al»; «Geri al» puts it back (database follow as before, back in the list). The booking window
// explains its ✅ buttons; un-pressing ✅✅✅ later (from the calendar) says the booking is back in «Ləğv olunanlar».
// A «Gəlmədi» marked ✅✅✅ stays a «Gəlmədi» (owner) — no such message.
const { open, check, seed, uuid, goDay, AGENT, R1 } = require("../lib");
const CR = "2026-12-01T06:00:00.000Z", DAY = "2026-12-16";
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: DAY, time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 2, created_by: AGENT, created_at: CR, updated_at: CR }, o);
const inList = async (p, nm) => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(400); return (await p.textContent("#plist")).includes(nm); };
const undoTxt = (p) => p.evaluate(() => { const u = document.getElementById("undo"); return u && u.className === "on" ? u.textContent.replace(/\s+/g, " ") : ""; });
const toastTxt = (p) => p.evaluate(() => { const t = document.getElementById("toast"); return t && t.className === "on" ? t.textContent : ""; });
const help = (p) => p.evaluate(() => { const e = document.querySelector("#sheet .folhelp"); return e ? e.textContent : ""; });

module.exports = async () => {
  {
    const db = seed();
    db.appts.push(ap({ name: "Satılan", phone: "050 555 10 10" }), ap({ name: "Gəlməyən", phone: "050 555 10 20", time: "13:00", status: "noshow", follow: 2 }));
    const s = await open(AGENT, { db, clock: "2026-12-19T08:00:00Z" });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const row = (nm) => s.db.appts.find((a) => a.name === nm);
      check(await inList(p, "Satılan"), "before: in «Ləğv olunanlar»");
      await p.click("#plist >> text=Satılan"); await p.locator("#sheet .folbtns").waitFor();
      check(/✅ və ✅✅ — xatırlatmalar/.test(await help(p)) && /✅✅✅ «Satış edildi» — qəbul «Ləğv olunanlar»dan çıxır/.test(await help(p)), "the window explains the buttons: " + await help(p));
      await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(600);
      check(row("Satılan").follow === 3, "database: follow 3");
      const u = await undoTxt(p);
      check(/Satış edildi: qəbul «Ləğv olunanlar»dan çıxdı, Statistikada «Uğurlu» sayılır\./.test(u) && /Geri al/.test(u), "the message with «Geri al»: " + u);
      check(/bu qəbul «Ləğv olunanlar»da deyil/.test(await help(p)) && (await p.locator('#sheet [data-act="follow"][data-n="3"][aria-pressed="true"]').count()) === 1, "the window: sold, ✅✅✅ still there to un-press: " + await help(p));
      // «Geri al»: back as it was (follow 2), back in the list
      await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(600);
      check(row("Satılan").follow === 2 && row("Satılan").status === "cancel", "«Geri al»: database follow 2, cancel: " + row("Satılan").follow);
      check(/✅ və ✅✅ — xatırlatmalar/.test(await help(p)), "«Geri al»: the open window shows it cancelled again");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      check(await inList(p, "Satılan"), "«Geri al»: back in «Ləğv olunanlar»");
      // press again, close: out of the list
      await p.click("#plist >> text=Satılan"); await p.locator("#sheet .folbtns").waitFor();
      await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(600);
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      check(!(await inList(p, "Satılan")), "sold: out of «Ləğv olunanlar»");
      // un-press from the calendar: the message says it is back
      await p.click('#tabs [data-tab="day"]'); await goDay(p, DAY); await p.waitForTimeout(400);
      await p.click("#cal .ev >> text=Satılan"); await p.locator("#sheet .folbtns").waitFor();
      await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(400);
      check(/«Satış edildi» götürüldü: qəbul yenidən «Ləğv olunanlar»dadır\./.test(await toastTxt(p)), "un-pressed: the message: " + await toastTxt(p));
      check(row("Satılan").follow === 2, "un-pressed: database follow 2");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      check(await inList(p, "Satılan"), "un-pressed: back in «Ləğv olunanlar»");
      // a «Gəlmədi» with ✅✅✅: only a mark, stays in the list, no «Satış edildi» message
      await p.click("#plist >> text=Gəlməyən"); await p.locator("#sheet .folbtns").waitFor();
      check(/«Gəlmədi»: ✅, ✅✅, ✅✅✅ yalnız işarədir/.test(await help(p)), "noshow window: " + await help(p));
      await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(500);
      check(row("Gəlməyən").follow === 3 && row("Gəlməyən").status === "noshow" && !/Satış edildi:/.test(await undoTxt(p)), "noshow ✅✅✅: no message");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      check(await inList(p, "Gəlməyən"), "noshow ✅✅✅ stays in «Ləğv olunanlar»");
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
  {
    const db = seed();
    db.appts.push(ap({ name: "Satılan", phone: "050 555 10 10" }));
    const s = await open(AGENT, { db, clock: "2026-12-19T08:00:00Z", lang: "ru" });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await inList(p, "Satılan"); await p.click("#plist >> text=Satılan"); await p.locator("#sheet .folbtns").waitFor();
      await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(600);
      check(/Продажа сделана: запись ушла из «Отменённых», в статистике — «Успешно»\./.test(await undoTxt(p)), "ru message: " + await undoTxt(p));
      check(/этой записи нет в «Отменённых»/.test(await help(p)), "ru window: " + await help(p));
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
