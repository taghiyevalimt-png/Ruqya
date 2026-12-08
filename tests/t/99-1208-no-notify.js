// 08.12 (owner, queue item 14): notifications removed entirely, in the browser and in Android.
//  - Ayarlar has no «Bildirişlər» (for the admin, a specialist with a column, an agent); a phone that had it as the last
//    section opens Ayarlar on the first one; no «Bildirişləri aç» window at the start;
//  - the app asks the server nothing about notifications (no ruqya_notify_* / ruqya_push_* / notify_devices);
//  - cleaning of a device that had them on: an older Android app gets notifyConfig {"on":false} at the start (its
//    15-minute check and open line stop), the kept device token and «ask later» day are forgotten; a browser's service
//    worker is removed; sw.js shows no notice any more.
const fs = require("fs"), path = require("path");
const { open, check, OWNER, SPEC, AGENT, seed } = require("../lib");
module.exports = async () => {
  const sw = fs.readFileSync(path.join(__dirname, "..", "..", "sw.js"), "utf8");
  check(!/showNotification/.test(sw) && /unregister\(\)/.test(sw) && /unsubscribe\(\)/.test(sw), "sw.js only removes itself and the subscription");
  for (const who of [OWNER, SPEC, AGENT]) {
    const app = () => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 99, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)), notifyTest() {} };
      try { if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); localStorage.setItem("ruqya.ntok", "d0000000-0000-4000-8000-000000000001"); localStorage.setItem("ruqya.setsec", "notify"); } } catch (e) {} };
    const s = await open(who, { db: seed(), init: [app, null] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const r = await p.evaluate(() => ({ cfg: window.__cfg, tok: localStorage.getItem("ruqya.ntok"), ask: localStorage.getItem("ruqya.ntfask"), win: !!document.getElementById("ntfask") }));
      check(r.cfg.length >= 1 && r.cfg.every((x) => x.on === false), who + ": the older Android app is told to stop: " + JSON.stringify(r.cfg));
      check(r.tok === null && r.ask === null && !r.win, who + ": token forgotten, no window: " + JSON.stringify(r));
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
      const secs = await p.$$eval('#top [data-act="set-sec"]', (b) => b.map((x) => x.dataset.id + (x.getAttribute("aria-pressed") === "true" ? "*" : "")));
      check(!secs.some((x) => /^notify/.test(x)) && secs.some((x) => /\*$/.test(x)), who + ": no «Bildirişlər», a section is open: " + secs);
      check(!/Bildiriş|Уведомлен|xatırlatsın|Axşam hesabatı/.test(await p.textContent("#main")), who + ": nothing about notices on the page");
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const calls = s.ctl.log.filter((l) => /ruqya_(notify|push)_|notify_devices|functions\/v1\/notify/.test(l));
      check(!calls.length, who + ": nothing asked about notices: " + calls.join(" | "));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // a browser that has the old worker: removed at the start
  const s = await open(SPEC, { db: seed() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    const before = await p.evaluate(() => navigator.serviceWorker.register("sw.js?old=1").then(() => navigator.serviceWorker.getRegistrations()).then((g) => g.length).catch((e) => "err " + e));
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    const after = await p.evaluate(() => navigator.serviceWorker.getRegistrations().then((g) => g.length));
    check(after === 0, "the service worker is gone after the start: before " + before + ", after " + after);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
