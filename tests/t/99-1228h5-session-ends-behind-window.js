// 28.12 (statistics, helper 5): a session that ended while any window was open over Statistika (a number being typed, «Ayrıca», the
// Excel window) was noted as «drawn»: after closing the window «Uğurlu» stayed old until something else changed, and the ready Excel
// file stayed older than the statistics though its window says it is made again at every change.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  // a day whose 12:30 is already past: the sign-in token of the test stays valid (its renewal draws the screen again)
  const nb = new Date(Date.now() + 4 * 36e5).toISOString(), t = nb.slice(11, 16) > "12:30" ? nb.slice(0, 10) : L.bakuToday(-1), db = L.seed(), a = db.appts[0]; db.appts.length = 0;
  for (const h of ["10:00", "11:00"]) db.appts.push(Object.assign({}, a, { id: L.uuid(), name: "P " + h, phone: "050 234 56 7" + db.appts.length, date: t, time: h, duration: 60, status: "wait", created_by: L.AGENT, created_at: t + "T05:00:00Z", updated_at: t + "T05:00:00Z" }));
  const s = await L.open(L.OWNER, { db, clock: t + "T06:50:00Z", rt: true });   // 10:50 Baku
  try {
    const p = s.page; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await L.goSec(p, "cweek");
    for (let i = 0; i < 10; i++) { await p.clock.runFor(30000); await p.waitForTimeout(200); }   // 10:55: the work of the start (other tabs drawn ahead, registrations read) is over
    const ug = () => p.evaluate(() => +document.querySelectorAll("#main .pertot b")[1].textContent);
    check(await ug() === 0, "10:55: nothing has ended: " + await ug());
    await p.click('#main [data-st^="big-"] [data-act="st-copy-one"]'); await p.locator("#sheet .onelist").waitFor();
    await p.clock.runFor(6 * 60000 + 30000); await p.waitForTimeout(300);   // 11:01
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300); await p.clock.runFor(61000); await p.waitForTimeout(300);
    check(await ug() === 1, "11:02, the window closed a minute ago: «Uğurlu» 1, on the screen " + await ug());
    // the ready Excel file is made again when a session ends
    await p.click('[data-act="xls"]'); await p.locator("#sheet a[download]").waitFor(); const u1 = await p.getAttribute("#sheet a[download]", "href");
    await p.clock.runFor(57 * 60000); await p.waitForTimeout(1500);   // 11:59: nothing has ended yet
    for (let i = 0; i < 6; i++) { await p.clock.runFor(15000); await p.waitForTimeout(400); }
    await p.locator("#sheet a[download]").waitFor();
    const u2 = await p.getAttribute("#sheet a[download]", "href"), at = await p.evaluate(() => { const m = /\d\d:\d\d/.exec(document.querySelector("#sheet .hint.small").textContent); return m && m[0]; });
    check(u1 !== u2 && at >= "12:00", "the file is made again after 12:00: " + at);
  } finally { await s.close(); }
};
