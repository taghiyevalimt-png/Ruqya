// 31.12: a patient whose number is «.», «-» or a word had «Telefon kontaktlarına əlavə et» in his card, which could only answer «no patient with a number».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], mk = (name, phone, h) => Object.assign({}, a, { id: L.uuid(), name, phone, time: h, duration: 60 });
  db.appts = [mk("Nöqtə", ".", "10:00"), mk("Sözlü", "Nömrə unudub", "11:00"), mk("Nömrəli", "050 234 56 78", "12:00")];
  const s = await L.open(L.OWNER, { db }), p = s.page; p.setDefaultTimeout(15000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="all"]'); const r = {};
    for (const n of ["Nöqtə", "Sözlü", "Nömrəli"]) { await p.locator('#plist [data-act="patient"]', { hasText: n }).click(); await p.locator("#sheet .pvisits").waitFor(); r[n] = await p.locator('#sheet [data-act="contact-one"]').count(); await p.locator('#sheet [data-act="close"]').first().click(); await p.waitForTimeout(500); }
    check(r["Nömrəli"] === 1, "with a number: the button is there"); check(!r["Nöqtə"] && !r["Sözlü"], "without a number: no dead button " + JSON.stringify(r));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
