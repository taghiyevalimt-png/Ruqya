// 14.12 (the error journal: Amina 14:53 «DB PATCH appts 23505: Bu saat artiq tutulub», Nərmin 14:57 the same on POST).
// A deleted booking leaves the screen at once but its delete goes to the server 5 s later (for «Geri al»). Both deleted
// a placeholder («A», «H») and at once put a patient on its time: the server still had the placeholder and refused.
// Now a new or changed booking first sends the waiting deletes and is sent after them.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const d = L.bakuToday(2), iso = (ms) => new Date(ms).toISOString();
  const db = L.seed(); db.appts = [];
  const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R2, date: d, duration: 90, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", phone: "", created_by: L.AGENT, created_at: iso(Date.now() - 864e5), updated_at: iso(Date.now() - 864e5) }, o));
  mk({ time: "10:00", name: "A" });
  mk({ time: "14:00", name: "Mahnura", phone: "050 222 33 44" });
  const s = await L.open(L.AGENT, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await L.goDay(p, d); await p.waitForTimeout(300);
    // delete the placeholder
    await p.click('#cal .ev:has-text("A")'); await p.waitForTimeout(300);
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(800); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(400);
    check(s.db.appts.some((a) => a.name === "A"), "(the delete waits for «Geri al»)");
    s.ctl.log.length = 0;
    // at once: move Mahnura onto its time
    await p.click('#cal .ev:has-text("Mahnura")'); await p.waitForTimeout(300);
    await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(300);
    await p.fill("#f-time", "10:00"); await p.dispatchEvent("#f-time", "change"); await p.waitForTimeout(100);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(2500);
    const iD = s.ctl.log.findIndex((l) => /^DELETE \/rest\/v1\/appts/.test(l)), iP = s.ctl.log.findIndex((l) => /^PATCH \/rest\/v1\/appts/.test(l));
    check(iD >= 0 && iP > iD, "the delete reaches the server before the change (the server checks the time against what it has): " + s.ctl.log.filter((l) => !/^GET/.test(l)).join(" | "));
    const m = s.db.appts.find((a) => a.name === "Mahnura");
    check(!s.db.appts.some((a) => a.name === "A") && m && m.time.slice(0, 5) === "10:00", "the placeholder is deleted and the patient takes its time: " + JSON.stringify([s.db.appts.map((a) => a.name + " " + a.time)]));
    const shown = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent).join(" | "));
    check(/Mahnura/.test(shown) && !/Serverlə|saxlanmadı/.test(await p.evaluate(() => document.body.innerText)), "no refusal, the calendar shows her at 10:00: " + shown);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
