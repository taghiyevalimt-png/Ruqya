// Owner 28.11: «у всех юзеров на телефоне включи уведомления по дефолту, чтобы им приходили уведомления когда пишут
// сообщения. Они сами в настройках уже пусть имеют возможность отключить уведомления.»
//  - the Android app arms its notification check by itself at the start (no tap);
//  - a browser that already allows notices subscribes by itself; one that was never asked shows «Bildirişləri aç» in Mesajlar;
//  - Ayarlar → Bildirişlər is there for every user (also an agent): «Yeni mesaj gələndə xəbər ver» ✓ at first, ✕ turns it off.
const { open, check, AGENT, SPEC, seed } = require("../lib");
const fakePush = () => { const fake = { endpoint: "https://push.example/m1", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "B" + "A".repeat(86), auth: "AAAAAAAAAAAAAAAAAAAAAA" } }; }, unsubscribe() { window.__unsub = 1; window.__sub = null; return Promise.resolve(true); } };
  window.__sub = null; if (window.PushManager) { PushManager.prototype.subscribe = function () { window.__sub = fake; return Promise.resolve(fake); }; PushManager.prototype.getSubscription = function () { return Promise.resolve(window.__sub); }; } };
module.exports = async () => {
  // Android app: armed at the start
  {
    const s = await open(AGENT, { db: seed(), init: [() => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 4, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)), notifyTest() {}, notifyMsg() {} }; }, null] });
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const cfg = await p.evaluate(() => window.__cfg);
      check(cfg.length >= 1 && cfg[cfg.length - 1].on === true && /^d0000000-/.test(cfg[cfg.length - 1].token), "Android: the check is armed by itself for messages: " + JSON.stringify(cfg));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // a browser that already allows notices: subscribed by itself
  {
    const s = await open(AGENT, { db: seed(), init: [fakePush, null] });
    try { const p = s.page; await s.context.grantPermissions(["notifications"]); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      check(s.db.notify && s.db.notify.subs.length === 1 && s.db.notify.subs[0].user === AGENT, "web, allowed before: subscribed without a tap: " + JSON.stringify(s.db.notify && s.db.notify.subs));
      await p.click('#tabs [data-tab="msg"]'); await p.waitForTimeout(400);
      check(await p.locator('#main [data-act="ntf-allow"]').count() === 0, "nothing to ask then");
    } finally { await s.close(); }
  }
  // a browser never asked: the note in Mesajlar, one tap turns it on
  {
    const s = await open(SPEC, { db: seed(), init: [fakePush, null] });
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
      await p.click('#tabs [data-tab="msg"]'); await p.waitForTimeout(500);
      const perm = await p.evaluate(() => Notification.permission);
      if (perm === "default") {
        check(await p.locator('#main [data-act="ntf-allow"]').isVisible(), "never asked: «Bildirişləri aç» in Mesajlar");
        await s.context.grantPermissions(["notifications"]); await p.click('#main [data-act="ntf-allow"]'); await p.waitForTimeout(1500);
        check(s.db.notify.subs.length === 1, "one tap: subscribed");
      } else check(true, "this browser answers «" + perm + "» without asking (headless) — the note is not needed");
      // Ayarlar → Bildirişlər: the message choice, on at first; ✕ turns it off
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
      await p.click('#top [data-act="set-sec"][data-id="notify"]'); await p.waitForTimeout(800);
      check(/Yeni mesaj gələndə xəbər ver/.test(await p.textContent("#main")), "the message choice is there");
      check(await p.getAttribute('[data-act="ntf-msg"][data-id="2"]', "aria-pressed") === "true", "on at first (✓)");
      await p.click('[data-act="ntf-msg"][data-id="0"]'); await p.waitForTimeout(1200);
      check(s.db.notify.prefs[SPEC] && s.db.notify.prefs[SPEC].on_msg === false, "✕: saved on the server");
      check(await p.getAttribute('[data-act="ntf-msg"][data-id="0"]', "aria-pressed") === "true", "✕ stays chosen");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // an agent (no column, not an admin) has the section too
  {
    const s = await open(AGENT, { db: seed() });
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
      check(await p.locator('#top [data-act="set-sec"][data-id="notify"]').count() === 1, "an agent: «Bildirişlər» is there (messages)");
    } finally { await s.close(); }
  }
};
