// 08.12 (owner, queue item 17): the specialist's share in percent of a service's price is removed. In the app the shares
// of a service (percent and amount) have been shown and used nowhere since 24.11 (bookings carry no price); the app
// still loaded them at every refresh and followed their changes. Now it does not ask for them at all; nothing in
// Ayarlar asks for a percent; the rows stay in the database untouched.
const { open, check, OWNER, R1, seed } = require("../lib");
module.exports = async () => {
  const db = seed(); db.service_shares = [{ reader_id: R1, service: "Ruqya", pct: 30, amt: null }, { reader_id: R1, service: "Hicama", pct: null, amt: 10 }];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(400);
    await p.click('#main [data-act="edit-reader"]').catch(() => {}); await p.waitForTimeout(400);
    const t = await p.evaluate(() => document.getElementById("main").textContent + " " + ((document.getElementById("sheet") || {}).textContent || ""));
    check(!/%|faiz|процент/i.test(t), "no percent anywhere in Ayarlar → Mütəxəssislər: " + t.slice(0, 200));
    await p.evaluate(() => window.dispatchEvent(new Event("focus"))); await p.waitForTimeout(1500);
    const asked = s.ctl.log.filter((l) => /service_shares/.test(l));
    check(!asked.length, "the service shares are not asked for: " + asked.join(" | "));
    check(s.db.service_shares.length === 2, "the rows stay");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
