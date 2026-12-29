// A cancelled booking; then a break is put on its time (cancelled ones are not counted there). «Geri qaytar» put the patient
// into the break without a word. Now said; a second tap brings it back anyway. A past one comes back at once.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0]; Object.assign(a, { name: "Fərizə", phone: "050 234 56 78", date: L.bakuToday(2), time: "12:00", status: "cancel" });
  const b = { ...a, id: L.uuid(), name: "Köhnə", phone: "050 234 56 79", date: L.bakuToday(-1) }; db.appts = [a, b];
  db.breaks.push({ id: L.uuid(), title: "Məzuniyyət", start_time: "00:00", end_time: "23:59", reader_id: null, days: null, date_from: L.bakuToday(-1), date_to: L.bakuToday(3), skip: null, mday: null, created_at: new Date().toISOString() });
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(400);
    const st = (n) => s.db.appts.find((x) => x.name === n).status, btn = (n) => '#plist .card:has-text("' + n + '") [data-act="status"]';
    await p.click(btn("Fərizə")); await p.waitForTimeout(800);
    const m = await p.evaluate(() => document.body.textContent);
    check(st("Fərizə") === "cancel" && /Bu vaxt fasilədir: Məzuniyyət/.test(m), "the first tap says there is a break: " + st("Fərizə"));
    await p.click(btn("Fərizə")); await p.waitForTimeout(900);
    check(st("Fərizə") === "wait", "a second tap brings it back anyway");
    if (await p.locator(btn("Köhnə")).count()) { await p.click(btn("Köhnə")); await p.waitForTimeout(900); check(st("Köhnə") === "wait", "a past one at once"); }
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
