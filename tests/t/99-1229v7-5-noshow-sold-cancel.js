// An old «Gəlmədi» with ✅✅✅ brought back by «Geri qaytar» and cancelled again: the row went to the server as cancel + ✅✅✅,
// that is «Satış edildi» — «Uğurlu» in Statistika instead of «Ləğv», and not in «Ləğv olunanlar».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0]; Object.assign(a, { name: "Fərizə", phone: "050 234 56 78", date: L.bakuToday(1), time: "12:00", status: "noshow", follow: 3 });
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(400);
    await p.click('#plist .card:has-text("Fərizə") [data-act="status"]'); await p.waitForTimeout(900);
    const r = () => s.db.appts.find((x) => x.name === "Fərizə"); check(r().status === "wait", "(brought back)");
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); await L.goDay(p, L.bakuToday(1));
    await p.click('#cal .ev[data-id="' + a.id + '"]'); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(900);
    check(r().status === "cancel" && !(+r().follow >= 3), "a plain «Ləğv», not «Satış edildi»: " + r().status + " follow " + r().follow);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
