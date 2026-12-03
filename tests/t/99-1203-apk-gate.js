// 03.12 (owner): every Android user of an app older than version 6 (before the fixed signing key) gets, on the next
// start, a window that cannot be closed: «Вам необходимо установить новую версию, чтобы вы могли продолжать работать»
// with «Yenilə» — a link that downloads the new APK. Version 6 and the browser (iPhone, computer) see nothing.
const { open, check, OWNER } = require("../lib");
const asApp = (v) => [(ver) => {
  const ua = navigator.userAgent + " RuqyaApp";
  try { Object.defineProperty(Navigator.prototype, "userAgent", { get: () => ua, configurable: true }); } catch (e) {}
  if (ver !== null) window.RuqyaApp = { setWidgetData() {}, setLook() {}, version: () => ver };
}, v];
module.exports = async () => {
  for (const [name, init, want] of [["app v5", asApp(5), true], ["app without version", asApp(null), true], ["app v6", asApp(6), false], ["browser", null, false]]) {
    const s = await open(OWNER, init ? { init } : {});
    try {
      const p = s.page; await p.waitForTimeout(3500);
      const has = await p.locator("#mustupd").count();
      check(!!has === want, name + ": the update window " + (want ? "is shown" : "is not shown"));
      if (want) {
        const t = await p.textContent("#mustupd");
        check(/İşləməyə davam etmək üçün tətbiqin yeni versiyasını quraşdırmalısınız/.test(t), name + ": the text: " + t);
        check((await p.getAttribute("#mu-go", "href")) === "https://github.com/taghiyevalimt-png/Ruqya/releases/latest/download/Ruqya.apk", name + ": «Yenilə» downloads the APK");
        check((await p.textContent("#mu-go")).trim() === "Yenilə", name + ": the button says «Yenilə»");
        // it cannot be closed: Escape, a tap outside, a tab button behind it
        await p.keyboard.press("Escape"); await p.mouse.click(10, 10); await p.waitForTimeout(300);
        check(await p.locator("#mustupd").count() === 1 && await p.locator("#mustupd").isVisible(), name + ": still there after Escape and a tap outside");
        const behind = await p.evaluate(() => { const r = document.querySelector("#mustupd").getBoundingClientRect(); return r.width >= innerWidth && r.height >= innerHeight && document.querySelector(".app").inert === true; });
        check(behind, name + ": it covers the whole screen and the app behind it takes no taps");
        // a new screen drawn by the app does not remove it
        await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(800);
        check(await p.locator("#mustupd").count() === 1, name + ": still there after the app redraws");
      }
      check(!s.errors.length, name + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // Russian
  const s = await open(OWNER, { init: [(ver) => { const ua = navigator.userAgent + " RuqyaApp"; try { Object.defineProperty(Navigator.prototype, "userAgent", { get: () => ua, configurable: true }); } catch (e) {} try { localStorage.setItem("ruqya.lang", "ru"); } catch (e) {} window.RuqyaApp = { setWidgetData() {}, version: () => ver }; }, 5] });
  try {
    const p = s.page; await p.waitForTimeout(3500);
    const t = await p.textContent("#mustupd");
    check(/Вам необходимо установить новую версию, чтобы вы могли продолжать работать/.test(t) && (await p.textContent("#mu-go")).trim() === "Обновить", "Russian: " + t);
  } finally { await s.close(); }
};
