// 31.12: an admin goes back in the calendar and deletes an old booking («Səhvən yazılıb — tamamilə sil»): the patient's visits went on
// counting it («Pasiyentlər», ⭐VIP) until the next day — the count of older visits kept on the phone was not read again.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); Object.assign(db.appts[0], { date: "2027-02-10", created_at: "2027-02-10T08:00:00+00:00", updated_at: "2027-02-10T08:00:00+00:00" });
  const at = "2026-11-10T08:00:00+00:00", A = Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-11-11", name: "Səhv Yazılan", phone: "050 234 56 71", created_at: at, updated_at: at }); db.appts.push(A);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z", hooks: { after: (ty, t, row, old) => { if (ty === "DELETE") s.ctl.rt("DELETE", t, null, { id: old.id }); } } });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(5500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    check(/Səhv Yazılan/.test(await p.textContent("#main")), "the old patient is in the list");
    await p.evaluate(() => window.ruqyaOpen("2026-11-11")); await p.waitForTimeout(2500);
    await p.click('#main [data-id="' + A.id + '"]'); await p.waitForTimeout(500);
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(900); await p.click('#sheet [data-act="del-appt"]');
    await p.waitForTimeout(7500); check(!s.db.appts.some((a) => a.id === A.id), "deleted on the server");
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(3000);
    check(!/Səhv Yazılan/.test(await p.textContent("#main")), "the deleted booking still counts: its patient is in the list");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
