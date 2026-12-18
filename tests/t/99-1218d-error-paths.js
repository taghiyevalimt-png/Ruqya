// 18.12 (d) (round 7, error paths): what the user sees when the server refuses a change or does not answer.
// 1) the server's rules are written without Azerbaijani letters («Qayda: rezerv legv olunmur», «Xatirlatma yalniz legv
//    olunana», «Qayda: muddet», «Qayda: telefon»…): they fell to «yazılan məlumat düzgün deyil» / «icazəniz yoxdur»
//    (nothing of what to do); a delete refused said «dəyişə bilər»;
// 2) a journal restore onto a taken time said «Başqa saat seçin» (a restore has no time to choose) or only «Bunu bərpa
//    etmək olmur»; a restore / merge / anonymize with no answer said «Yadda saxlanmadı» instead of «no connection»,
//    and their refusals were not in the error list;
// 3) a staff save answered by a gateway error without a code (502) said «baza yenilənməlidir».
// Each refused booking: the screen goes back (no ghost row), what was typed is kept, the refusal is logged once, no raw
// server text (SQL, constraint names, JSON, ASCII-only Azerbaijani) reaches the user, in az and ru.
const L = require("../lib");
const { check } = L;
const RAW = /artiq|legv|muddet|deyisir|silir|olunmur|olunana|Qayda:|constraint|violates|relation|PGRST|XX000|<html|JWT|\{|duplicate key|Failed to fetch|TypeError/;
const shown = (p) => p.evaluate(() => [...document.querySelectorAll(".note.warnbox p")].map((e) => e.textContent.trim()).join(" | "));
const errN = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem("ruqya.errlog") || "[]").length; } catch (e) { return -1; } });
const CASES = [
  [400, { code: "23514", message: "Qayda: rezerv legv olunmur" }, /Bu rezerv başqa telefonda dəyişib/, /Этот резерв изменили на другом телефоне/],
  [400, { code: "23514", message: "Qayda: qebul rezerv ola bilmez" }, /Bu rezerv başqa telefonda dəyişib/, /Этот резерв изменили/],
  [403, { code: "42501", message: "Xatirlatma yalniz legv olunana" }, /artıq ləğv olunmuş deyil/, /уже не отменена/],
  [400, { code: "23514", message: "Qayda: muddet" }, /30 dəqiqədən 3 saata/, /от 30 минут до 3 часов/],
  [400, { code: "23514", message: "Qayda: telefon" }, /mobil nömrəsini yazmaq vacibdir/, /./],
  [403, { code: "42501", message: "Yalniz yazan ve admin silir" }, /yalnız onu yazan və admin silə bilər/, /удалить только/],
  [409, { code: "23505", message: "Bu saat artiq tutulub" }, /Bu saat artıq tutulub/, /уже занято/],
  [502, "<html>502 Bad Gateway</html>", /Yadda saxlanmadı/, /Не сохранено/],
];
async function bookingCases(s, lang) {
  const p = s.page;
  for (const [st, body, az, ru] of CASES) {
    await p.evaluate(() => localStorage.removeItem("ruqya.draft.v1"));
    await p.click("#fab"); await p.waitForSelector("#f-reader");
    await p.selectOption("#f-reader", { index: 1 }); await p.fill("#f-time", "16:00"); await p.fill("#f-name", "Sınaq"); await p.fill("#f-phone", "050 222 33 44");
    const e0 = await errN(p);
    s.ctl.failWrite = { status: st, body };
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(900);
    const m = await shown(p), tag = lang + " " + st + " «" + (body.message || body) + "»";
    check((lang === "ru" ? ru : az).test(m), tag + ": a message that says what happened: " + m);
    check(!RAW.test(m), tag + ": no raw server text: " + m);
    if (lang === "ru") check(!/[əığş]/i.test(m.replace(/Sınaq/g, "")) && /[а-я]/i.test(m), tag + ": in Russian: " + m);
    check(!s.db.appts.some((a) => a.name === "Sınaq"), tag + ": nothing half-saved");
    check(!(await p.locator('#cal .ev:has-text("Sınaq")').count()), tag + ": no ghost booking on the screen");
    check(/Sınaq/.test(await p.evaluate(() => localStorage.getItem("ruqya.draft.v1") || "")), tag + ": what was typed is kept");
    check((await errN(p)) === e0 + 1, tag + ": the refusal is logged once: " + e0 + " → " + (await errN(p)));
  }
}
module.exports = async () => {
  const t = L.bakuToday(0), A1 = L.uuid();
  for (const lang of ["az", "ru"]) {
    const db = L.seed();
    db.audit_log = [{ id: 2005, at: new Date(Date.now() - 3600e3).toISOString(), uid: L.AGENT, tbl: "appts", op: "DELETE", row_id: A1, old: { id: A1, name: "Səbinə", date: t, time: "11:00", reader_id: L.R1, phone: "055 000 11 22", status: "wait", created_by: L.AGENT }, new: null }];
    const s = await L.open(L.OWNER, { db, lang });
    try {
      const p = s.page; p.setDefaultTimeout(6000); await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.waitForTimeout(1500);
      await bookingCases(s, lang);
      if (lang === "ru") { check(!s.errors.length, "no page errors: " + s.errors.join("; ")); continue; }
      // 2) the journal's restore
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250);
      await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
      await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor({ timeout: 5000 });
      const RC = [[{ status: 409, body: { code: "23505", message: "Bu saat artiq tutulub" } }, /Bərpa olmur: bu vaxta artıq başqa qəbul yazılıb/, 1],
        [{ status: 400, body: { code: "22023", message: "Bunu berpa etmek olmur: duplicate key value violates unique constraint \"appts_slot\"" } }, /Bərpa olmur: bu vaxta artıq başqa qəbul yazılıb/, 1],
        ["net", /Serverlə əlaqə yoxdur/, 0]];
      for (const [f, re, logged] of RC) {
        const e0 = await errN(p);
        s.ctl.failRpc = { ruqya_restore: f };
        await p.click('#sheet [data-act="restore"][data-id="2005"]'); await p.waitForTimeout(900);
        const m = await shown(p);
        check(re.test(m) && !RAW.test(m), "restore " + (f.body ? f.body.message : f) + ": " + m);
        check((await errN(p)) === e0 + logged, "restore " + (f.body ? f.body.message : f) + ": logged " + logged + ": " + e0 + " → " + (await errN(p)));
      }
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
      // 3) a staff save answered 502 by the gateway
      await p.click('[data-act="edit-staff"][data-id="' + L.AGENT + '"]'); await p.locator("#s-name").waitFor();
      await p.fill("#s-name", "Yeni Ad Sınaq");
      s.ctl.failWrite = { status: 502, body: "<html>502 Bad Gateway</html>" };
      await p.click('[data-act="save-staff"]'); await p.waitForTimeout(1200);
      const m = await shown(p);
      check(/Yadda saxlanmadı/.test(m) && !/baza yenilənməlidir/.test(m) && !RAW.test(m), "staff save 502: " + m);
      const v = await p.evaluate(() => { const e = document.getElementById("s-name"); return e && !document.getElementById("overlay").hidden ? e.value : null; });
      check(v === "Yeni Ad Sınaq", "staff save 502: the form is open again as typed: " + v);
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
