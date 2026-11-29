// Owner 28.11: «в настройках уведомлений добавь тихие уведомления. Там только включить и отключить. Между ними пусть
// будет выбор тихих уведомлений». 29.11: «Mesajlar» removed — the choices are new bookings and the evening report.
//  - each choice is ✕ · Səssiz · ✓; «Səssiz» keeps it on, without sound;
//  - the notification settings are read at the start, so a device of a person who asked for notices registers by
//    itself; a browser that was never asked gets the window «Bildirişləri aç» on the first screen (it does not move
//    the calendar); «Sonra» hides it till tomorrow; nobody without notices is asked.
const { open, check, SPEC, AGENT, OWNER, seed } = require("../lib");
const fakePush = () => { const fake = { endpoint: "https://push.example/q1", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "B" + "A".repeat(86), auth: "AAAAAAAAAAAAAAAAAAAAAA" } }; }, unsubscribe() { return Promise.resolve(true); } };
  window.__sub = null; if (window.PushManager) { PushManager.prototype.subscribe = function () { window.__sub = fake; return Promise.resolve(fake); }; PushManager.prototype.getSubscription = function () { return Promise.resolve(window.__sub); }; } };
module.exports = async () => {
  {
    const db = seed(); db.notify = { prefs: { [SPEC]: { remind_min: null, on_new: true } }, subs: [], devices: [] };
    const s = await open(SPEC, { db, init: [fakePush, null], ntfAsk: true });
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
      check(await p.locator('[data-act="ntf-msg"]').count() === 0, "no message choice any more");
      const seg = await p.$$eval('[data-act="ntf-new"]', (xs) => xs.map((x) => [x.dataset.id, x.getAttribute("aria-pressed"), x.textContent.trim()]));
      check(seg.length === 3 && seg[0][2] === "✕" && seg[1][2] === "Səssiz" && seg[2][2] === "✓" && seg[2][1] === "true", "new bookings: ✕ · Səssiz · ✓ (on): " + JSON.stringify(seg));
      await p.click('[data-act="ntf-new"][data-id="1"]'); await p.waitForTimeout(1200);
      let pr = s.db.notify.prefs[SPEC];
      check(pr.on_new === true && pr.quiet_new === true, "«Səssiz»: on, quiet, saved: " + JSON.stringify(pr));
      await p.click('[data-act="ntf-new"][data-id="2"]'); await p.waitForTimeout(1000);
      pr = s.db.notify.prefs[SPEC]; check(pr.on_new === true && pr.quiet_new === false, "✓: with sound again");
      await p.click('[data-act="ntf-new"][data-id="1"]'); await p.waitForTimeout(1200);
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('#top [data-act="set-sec"][data-id="notify"]'); await p.waitForTimeout(1000);
      check(await p.getAttribute('[data-act="ntf-new"][data-id="1"]', "aria-pressed") === "true", "after a restart the choice reads back");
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
  // Android: a person who asked for notices registers by itself at the start; one who did not is not registered and not asked
  for (const [who, on] of [[SPEC, true], [AGENT, false]]) {
    const db = seed(); db.notify = { prefs: on ? { [SPEC]: { remind_min: 15, on_new: false } } : {}, subs: [], devices: [] };
    const s = await open(who, { db, init: [() => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 5, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)), notifyTest() {} }; }, null], ntfAsk: true });
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const cfg = await p.evaluate(() => window.__cfg);
      if (on) check(cfg.length >= 1 && cfg[cfg.length - 1].on === true, "Android with a reminder set: registers at the start: " + JSON.stringify(cfg));
      else check(!cfg.some((c) => c.on), "Android without notices: nothing registered: " + JSON.stringify(cfg));
      check(!(await p.locator("#ntfask").count()), "the app needs no window");
    } finally { await s.close(); }
  }
};
