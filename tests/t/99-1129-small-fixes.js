// 29.11 check of the app (owner: «каждую мелочь проверь»). Since 08.12 the notification parts are gone with the
// notifications (99-1208-no-notify.js); what stays: Ayarlar remembers its section after a restart, and an old #msg link
// (from the removed «Mesajlar») opens the calendar.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
    await p.click('#top [data-act="set-sec"][data-id="view"]'); await p.waitForTimeout(500);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
    check(await p.getAttribute('#top [data-act="set-sec"][data-id="view"]', "aria-pressed") === "true", "after a restart Ayarlar opens on «Görünüş» again");
    await p.goto(p.url().replace(/#.*$/, "") + "#msg"); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    check(await p.getAttribute('#tabs [data-tab="day"]', "aria-current") === "page" && await p.locator('#tabs [data-tab="msg"]').count() === 0, "an old #msg link: the calendar, no Mesajlar");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
