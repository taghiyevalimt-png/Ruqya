// 18.12 (round 4, old iPhones): checks for iOS 12–15 Safari / home-screen mode.
// 1) iOS 12 (iPhone 5s / 6 — their last system) has no Pointer Events: "pointerdown" never comes. The work put off while
//    a finger is on the screen (writing the saved copy, drawing days and tabs ahead) looked only at "pointerdown", so on
//    those iPhones it ran in the middle of a scroll — the jank the owner filmed on 29.11. A touch must count as well.
// 2) An iPhone zooms into a field with text under 16 px (Ayarlar: percent / duration fields) and stays zoomed:
//    the viewport gets maximum-scale=1 on iPhone only (Safari ignores it for pinch zoom; Android would not).
// 3) PDF / Excel on an iPhone: a «download» link to a blob does nothing (or traps the user) in the home-screen app;
//    where the share window takes files, the file goes through it («Save to Files»).
// 4) sw.js on iOS < 16.4 (no pushManager in a worker): the old worker still removes itself.
const L = require("../lib");
const { check } = L;
const IOS15 = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1";
const AND7 = "Mozilla/5.0 (Linux; Android 7.0; SM-J530F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/64.0.3282.137 Mobile Safari/537.36";
const IOS12 = "Mozilla/5.0 (iPhone; CPU iPhone OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1";
module.exports = async () => {
  {
    const src = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "sw.js"), "utf8");
    const on = {}; let unreg = 0;
    const self = { addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, registration: { unregister: () => { unreg++; return Promise.resolve(true); } } };   // no pushManager, as iOS 12–16.3
    let err = null; try { require("vm").runInNewContext(src, { self, Promise }); } catch (e) { err = e; }
    check(!err, "sw.js loads: " + err);
    let p0 = null; try { on.activate({ waitUntil: (p) => { p0 = p; } }); } catch (e) { err = e; }
    check(!err && p0, "sw.js activate does not throw without pushManager: " + err);
    await p0; check(unreg === 1, "the old worker removes itself on iOS < 16.4: " + unreg);
  }
  const init = [() => {
    // as Safari 12: no Pointer Events (a "pointerdown" listener is never called) and no requestIdleCallback
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (t, f, o) { if (/^pointer/.test(t)) return; return add.call(this, t, f, o); };
    try { delete window.PointerEvent; window.PointerEvent = undefined; delete window.requestIdleCallback; window.requestIdleCallback = undefined; } catch (e) {}
    window.__cw = [];
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === "ruqya.cache.v1") window.__cw.push(Date.now()); return set.call(this, k, v); };
  }, null];
  const s = await L.open(L.OWNER, { db: L.seed(), init, touch: true, userAgent: IOS12, viewport: { width: 320, height: 568 } });
  try {
    const p = s.page;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    check(await p.evaluate(() => /\blite\b/.test(document.documentElement.className)), "iOS 12 gets the light mode");
    const t0 = await p.evaluate(() => Date.now());
    // a finger keeps touching the screen (scrolling) for 9 s: the saved copy must wait
    for (let i = 0; i < 18; i++) {
      await p.evaluate(() => {
        const b = document.getElementById("main") || document.body;
        const tc = new Touch({ identifier: 1, target: b, clientX: 5, clientY: 300 });
        b.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [tc], targetTouches: [tc], changedTouches: [tc] }));
        b.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [tc] }));
      });
      await p.waitForTimeout(500);
    }
    const during = await p.evaluate((t0) => window.__cw.filter((t) => t >= t0).length, t0);
    check(during === 0, "no saved-copy write while the finger is on the screen (iOS 12, touch only): " + during);
    await p.waitForTimeout(6000);
    const after = await p.evaluate((t0) => window.__cw.filter((t) => t >= t0).length, t0);
    check(after >= 1, "the copy is written once the finger is off: " + after);
    check(await p.evaluate(() => /maximum-scale=1/.test(document.querySelector('meta[name="viewport"]').content)), "iPhone: no zoom into small fields (maximum-scale=1)");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // 2) Android keeps pinch zoom
  const a = await L.open(L.OWNER, { db: L.seed(), userAgent: AND7, viewport: { width: 360, height: 640 } });
  try {
    await a.page.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    check(await a.page.evaluate(() => !/maximum-scale/.test(document.querySelector('meta[name="viewport"]').content)), "Android: the viewport is unchanged (pinch zoom stays)");
  } finally { await a.close(); }

  // 3) iOS 15 home-screen app: PDF and Excel go through the share window
  const init3 = [() => {
    window.__shared = [];
    navigator.canShare = function (d) { return !!(d && d.files && d.files.length && d.files[0] instanceof File); };
    navigator.share = function (d) { window.__shared.push(d.files.map((f) => f.name + "|" + f.type + "|" + f.size)); return Promise.resolve(); };
    try { Object.defineProperty(navigator, "standalone", { get: () => true }); } catch (e) {}
  }, null];
  const i = await L.open(L.OWNER, { db: L.seed(), init: init3, userAgent: IOS15, viewport: { width: 375, height: 667 } });
  try {
    const p = i.page;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800);
    for (const [act, ext, type] of [["pdf", ".pdf", "application/pdf"], ["xls", ".xlsx", "spreadsheetml"]]) {
      await p.evaluate((act) => document.querySelector('[data-act="' + act + '"]').click(), act);
      await p.locator('#sheet [data-act="file-share"], #sheet a.primary[download]').first().waitFor({ timeout: 60000 });
      check(await p.locator('#sheet [data-act="file-share"]').count() === 1 && await p.locator("#sheet a[download]").count() === 0, act + ": on the iPhone a share button, no blob «download» link");
      await p.click('#sheet [data-act="file-share"]'); await p.waitForTimeout(300);
      const sh = await p.evaluate(() => window.__shared.pop());
      check(sh && sh.length === 1 && sh[0].indexOf(ext + "|") > 0 && sh[0].indexOf(type) > 0 && +sh[0].split("|")[2] > 500, act + ": the file went to the share window: " + JSON.stringify(sh));
    }
    check(!i.errors.length, "no page errors: " + i.errors.join(" | "));
  } finally { await i.close(); }
};
