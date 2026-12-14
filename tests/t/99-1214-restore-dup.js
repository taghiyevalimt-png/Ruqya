// 14.12 (owner: «сотрудница поменяла Зейд на Логман, но всё равно Зейд показывает»). The journal: the client was put on
// another booking with Loğman (15.12 18:00), her Zeyd booking (16.12 21:00) cancelled — and 14 minutes later brought
// back by «Geri qaytar» without a word that the same number already has a booking ahead. Now «Geri qaytar» warns with
// that booking (as a new booking does); a second tap brings it back anyway.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const day = (n) => L.bakuToday(n), iso = (ms) => new Date(ms).toISOString();
  const db = L.seed(); db.appts = [];
  const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), duration: 90, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "onlayn", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: iso(Date.now() - 864e5), updated_at: iso(Date.now() - 864e5) }, o));
  mk({ reader_id: L.R1, date: day(1), time: "18:00", name: "Firazə", phone: "0504044197", status: "wait" });
  mk({ reader_id: L.R2, date: day(2), time: "21:00", name: "Fərizə", phone: "0504044197", status: "cancel" });
  mk({ reader_id: L.R2, date: day(3), time: "12:00", name: "Başqa", phone: "0551112233", status: "cancel" });
  const s = await L.open(L.AGENT, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(400);
    const st = (n) => s.db.appts.find((a) => a.name === n).status;
    await p.click('#plist .card:has-text("Fərizə") [data-act="status"]'); await p.waitForTimeout(700);
    const msg = await p.evaluate(() => document.body.textContent);
    check(st("Fərizə") === "cancel" && /artıq qəbul var/.test(msg) && /18:00/.test(msg), "the first tap warns of the booking ahead and does not bring it back: " + st("Fərizə"));
    await p.click('#plist .card:has-text("Fərizə") [data-act="status"]'); await p.waitForTimeout(1000);
    check(st("Fərizə") === "wait", "a second tap brings it back anyway");
    // a number with nothing ahead: back at once
    await p.click('#plist .card:has-text("Başqa") [data-act="status"]'); await p.waitForTimeout(1000);
    check(st("Başqa") === "wait", "no other booking ahead: brought back at the first tap");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
