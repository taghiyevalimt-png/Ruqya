// 29.11 check of the app (owner: «каждую мелочь проверь»):
//  1. Ayarlar → «Bildirişlər» was not remembered after a restart (the saved section was not on the allowed list);
//  2. the notification window closes with Escape on a computer (as «Sonra»);
//  3. Android: a device token the server no longer knows (phone off for 60 days, another account) is replaced —
//     before, the phone stayed registered with a dead token for ever and got no notices;
//  4. a message notice opens Mesajlar (#msg, and the app's / browser's tap).
const { open, check, OWNER, AGENT, seed } = require("../lib");
module.exports = async () => {
  {
    const s = await open(OWNER, { db: seed(), ntfAsk: true });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
      if (await p.evaluate(() => Notification.permission) === "default") {
        check(await p.locator("#ntfask").count() === 1, "the notification window is up");
        await p.keyboard.press("Escape"); await p.waitForTimeout(200);
        check(await p.locator("#ntfask").count() === 0, "Escape closes it");
        check(await p.evaluate(() => localStorage.getItem("ruqya.ntfask")) >= "2026-11-29", "…and it waits till tomorrow");
      }
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
      await p.click('#top [data-act="set-sec"][data-id="notify"]'); await p.waitForTimeout(500);
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
      check(await p.getAttribute('#top [data-act="set-sec"][data-id="notify"]', "aria-pressed") === "true", "after a restart Ayarlar opens on «Bildirişlər» again");
      // #msg opens Mesajlar
      await p.goto(p.url().replace(/#.*$/, "") + "#msg"); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      check(await p.getAttribute('#tabs [data-tab="msg"]', "aria-current") === "page" && await p.locator(".clist").count() === 1, "#msg (a tap on a message notice) opens Mesajlar");
      check(!/#msg/.test(p.url()), "…and the address is clean again");
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      await p.evaluate(() => window.ruqyaOpenMsg()); await p.waitForTimeout(300);
      check(await p.getAttribute('#tabs [data-tab="msg"]', "aria-current") === "page", "the app's tap (ruqyaOpenMsg) opens Mesajlar too");
      await p.click('.crow:has-text("Nurlana")'); await p.locator("#chat-in").waitFor(); await p.fill("#chat-in", "yarımçıq");
      await p.evaluate(() => window.ruqyaOpenMsg()); await p.waitForTimeout(600);
      check(await p.locator(".clist").count() === 1 && !(await p.evaluate(() => history.state && history.state.chat)), "a notice tapped inside a talk: the list, and no hidden «back» step left");
      await p.click('.crow:has-text("Nurlana")'); await p.locator("#chat-in").waitFor();
      check(await p.inputValue("#chat-in") === "yarımçıq", "…the unfinished text is kept");
      await p.click('[data-act="chat-back"]'); await p.waitForTimeout(400);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const db = seed();
    const s = await open(AGENT, { db, init: [() => { if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); localStorage.setItem("ruqya.ntok", "dead0000-0000-4000-8000-000000000000"); } window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 5, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)), notifyTest() {}, notifyMsgQ() {} }; }, null] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const cfg = await p.evaluate(() => window.__cfg), last = cfg[cfg.length - 1] || {};
      check(last.on === true && last.token && last.token !== "dead0000-0000-4000-8000-000000000000" && db.notify.devices.some((x) => x.token === last.token && x.user === AGENT), "a dead token is replaced by a new one: " + JSON.stringify(cfg));
      check(await p.evaluate(() => localStorage.getItem("ruqya.ntok")) === last.token, "…and kept");
      // a live token stays as it is
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const cfg2 = await p.evaluate(() => window.__cfg);
      check(cfg2[cfg2.length - 1].token === last.token && db.notify.devices.length === 1, "a live token is kept (no new device each start)");
    } finally { await s.close(); }
  }
};
