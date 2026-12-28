// The phone slept (or its live line was down) while an admin changed the working hours and the rights: back in the app the check read
// bookings, specialists, staff, breaks and the black list, but not these — the old ones stayed until the next whole copy (hours).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.app_settings = [{ id: "work", value: { r: {} } }];
  const s = await L.open(L.AGENT, { db, rt: true });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(6000);
    const all = {}; for (let i = 1; i <= 7; i++) all[i] = ["20:00", "21:00"]; const off = () => p.locator('#main [class*="wkoff"], #main .offh, #main .nowork').count();
    db.app_settings[0].value = { r: { [L.R1]: all } }; s.ctl.log.length = 0; const c0 = s.ctl.rtConn; s.ctl.rtWs.close();
    for (let i = 0; i < 60 && s.ctl.rtConn === c0; i++) await p.waitForTimeout(500); await p.waitForTimeout(3000);
    check(s.ctl.rtConn > c0, "the live line is back"); check(!s.ctl.log.some((x) => /GET .*\/staff\?.*order=/.test(x)), "not by a whole copy");
    await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Yeni Pasiyent"); await p.fill("#f-phone", "050 234 56 78"); await p.fill("#f-date", L.bakuToday(2)); await p.fill("#f-time", "12:00"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(!db.appts.some((a) => a.name === "Yeni Pasiyent"), "a booking outside the new hours is written without the warning"); void off;
  } finally { await s.close(); }
};
