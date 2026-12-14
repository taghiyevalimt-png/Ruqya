// 14.12 (the journal: «Tamella azer» → «H», «Amid» → «Nadir», «Zarina» → «.», 13.12 «Gülüm» → «Firazə»): staff open a
// booking and type another patient over it — name and number both changed. The first patient vanishes without a trace
// (not in «Ləğv olunanlar», not in his history). Now the first tap says so and saves nothing; a second tap saves it.
// Correcting only the name or only the number of the same patient is not stopped.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const d = L.bakuToday(3), iso = (ms) => new Date(ms).toISOString();
  for (const lang of ["", "ru"]) {
    const db = L.seed(); db.appts = [];
    const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R2, date: d, duration: 90, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", created_by: L.AGENT, created_at: iso(Date.now() - 864e5), updated_at: iso(Date.now() - 864e5) }, o));
    mk({ time: "10:00", name: "Tamella", phone: "070 311 38 21" });
    mk({ time: "14:00", name: "Kamran", phone: "050 111 22 33" });
    const s = await L.open(L.AGENT, { db, lang, viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await L.goDay(p, d); await p.waitForTimeout(300);
      const edit = async (who, name, phone) => {
        await p.click('#cal .ev:has-text("' + who + '")'); await p.waitForTimeout(300);
        await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(300);
        if (name != null) await p.fill("#f-name", name);
        if (phone != null) await p.fill("#f-phone", phone);
      };
      const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
      // another patient over Tamella
      await edit("Tamella", "Nadir", "055 712 72 42");
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(600);
      const e1 = await err();
      check(/Tamella/.test(e1) && /Nadir/.test(e1) && s.db.appts.some((a) => a.name === "Tamella"), lang + ": the first tap warns and saves nothing: " + e1);
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1000);
      check(s.db.appts.some((a) => a.name === "Nadir") && !s.db.appts.some((a) => a.name === "Tamella"), lang + ": a second tap saves it");
      // the same patient: only the name corrected — no warning
      await edit("Kamran", "Kamran Əliyev", null);
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1000);
      check(s.db.appts.some((a) => a.name === "Kamran Əliyev"), lang + ": a name corrected alone saves at once");
      await edit("Kamran Əliyev", null, "050 111 22 34");
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1000);
      check(s.db.appts.some((a) => a.phone === "050 111 22 34"), lang + ": a number corrected alone saves at once");
      check(!s.errors.length, lang + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
