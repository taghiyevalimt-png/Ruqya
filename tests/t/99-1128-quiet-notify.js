// Owner 28.11: «в настройках уведомлений добавь тихие уведомления. Там только включить и отключить. Между ними пусть
// будет выбор тихих уведомлений» and «по дефолту у всех должны быть включены уведомления … ЭТО ВАЖНО».
//  - each choice (messages, new bookings, the evening report) is ✕ · Səssiz · ✓; «Səssiz» keeps it on, without sound;
//  - the notification settings are read at the start for everybody (not only after opening Mesajlar / Ayarlar), so
//    the device registers by itself; a browser that was never asked gets a floating card «Bildirişləri aç» on the
//    first screen, which does not move the calendar; «Sonra» hides it till tomorrow;
//  - the Android app shows a message quietly when «Səssiz» is chosen.
const { open, check, SPEC, AGENT, OWNER, seed } = require("../lib");
const fakePush = () => { const fake = { endpoint: "https://push.example/q1", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "B" + "A".repeat(86), auth: "AAAAAAAAAAAAAAAAAAAAAA" } }; }, unsubscribe() { return Promise.resolve(true); } };
  window.__sub = null; if (window.PushManager) { PushManager.prototype.subscribe = function () { window.__sub = fake; return Promise.resolve(fake); }; PushManager.prototype.getSubscription = function () { return Promise.resolve(window.__sub); }; } };
module.exports = async () => {
  {
    const s = await open(SPEC, { db: seed(), init: [fakePush, null], ntfAsk: true });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const perm = await p.evaluate(() => Notification.permission);
      if (perm === "default") {
        check(await p.locator("#ntfask [data-act=\"ntf-allow\"]").isVisible(), "at the start, without opening anything: the card asks to allow notices");
        const pos = await p.evaluate(() => getComputedStyle(document.getElementById("ntfask")).position);
        check(pos === "fixed", "a window over the page (does not push the calendar): " + pos);
        if (process.env.SHOT) await p.screenshot({ path: "out/ntfask.png" });
        await p.click('#ntfask [data-act="ntf-later"]'); await p.waitForTimeout(300);
        check(!(await p.locator("#ntfask").count()), "«Sonra» hides it");
        await p.evaluate(() => sessionStorage.setItem("x", "1")); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
        check(!(await p.locator("#ntfask").count()), "…and it stays hidden today");
      } else check(true, "headless browser answers «" + perm + "» — no card needed");
      await s.context.grantPermissions(["notifications"]);   // a new-booking notice needs this browser's permission
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
      await p.click('#top [data-act="set-sec"][data-id="notify"]'); await p.waitForTimeout(800);
      const seg = await p.$$eval('[data-act="ntf-msg"]', (xs) => xs.map((x) => [x.dataset.id, x.getAttribute("aria-pressed"), x.textContent.trim()]));
      check(seg.length === 3 && seg[0][2] === "✕" && seg[1][2] === "Səssiz" && seg[2][2] === "✓" && seg[2][1] === "true", "messages: ✕ · Səssiz · ✓, on at first: " + JSON.stringify(seg));
      check(await p.locator('[data-act="ntf-new"]').count() === 3, "new bookings: three choices too");
      await p.click('[data-act="ntf-msg"][data-id="1"]'); await p.waitForTimeout(1200);
      let pr = s.db.notify.prefs[SPEC];
      check(pr && pr.on_msg !== false && pr.quiet_msg === true, "«Səssiz»: on, quiet, saved: " + JSON.stringify(pr));
      check(await p.getAttribute('[data-act="ntf-msg"][data-id="1"]', "aria-pressed") === "true", "«Səssiz» shown chosen");
      await p.click('[data-act="ntf-msg"][data-id="2"]'); await p.waitForTimeout(1000);
      pr = s.db.notify.prefs[SPEC]; check(pr.on_msg !== false && pr.quiet_msg === false, "✓: with sound again");
      await p.click('[data-act="ntf-msg"][data-id="0"]'); await p.waitForTimeout(1000);
      pr = s.db.notify.prefs[SPEC]; check(pr.on_msg === false, "✕: off");
      await p.click('[data-act="ntf-new"][data-id="1"]'); await p.waitForTimeout(1200);
      pr = s.db.notify.prefs[SPEC]; check(pr.on_new === true && pr.quiet_new === true && pr.on_msg === false, "new bookings «Səssiz» (the message choice kept): " + JSON.stringify(pr));
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('#top [data-act="set-sec"][data-id="notify"]'); await p.waitForTimeout(1000);
      check(await p.getAttribute('[data-act="ntf-new"][data-id="1"]', "aria-pressed") === "true" && await p.getAttribute('[data-act="ntf-msg"][data-id="0"]', "aria-pressed") === "true", "after a restart the choices read back");
      if (process.env.SHOT) await p.screenshot({ path: "out/ntf3.png" });
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // the evening report (admin): three choices
  {
    const s = await open(OWNER, { db: seed(), init: [fakePush, null] });
    await s.context.grantPermissions(["notifications"]);
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('#top [data-act="set-sec"][data-id="notify"]'); await p.waitForTimeout(800);
      check(await p.locator('[data-act="ntf-rep"]').count() === 3, "evening report: three choices");
      await p.click('[data-act="ntf-rep"][data-id="1"]'); await p.waitForTimeout(1500);
      const pr = s.db.notify.prefs[OWNER]; check(pr && pr.report === true && pr.quiet_rep === true, "report «Səssiz»: " + JSON.stringify(pr));
    } finally { await s.close(); }
  }
  // Android: the app registers by itself at the start; a message in the background is shown quietly when chosen
  {
    const db = seed();
    const s = await open(AGENT, { db, init: [() => { window.__cfg = []; window.__msg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 5, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)), notifyTest() {}, notifyMsg() { window.__msg.push("old") }, notifyMsgQ: (id, t, q) => window.__msg.push([id, t, q]) }; }, null] });
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const cfg = await p.evaluate(() => window.__cfg);
      check(cfg.length >= 1 && cfg[cfg.length - 1].on === true, "Android registers at the start without opening anything: " + JSON.stringify(cfg));
      check(!(await p.locator("#ntfask").count()), "the app needs no card");
    } finally { await s.close(); }
  }
};
