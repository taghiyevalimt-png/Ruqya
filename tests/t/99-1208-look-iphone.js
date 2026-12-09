// 08.12 (owner's iPhone screenshot: «the dark theme does not work»): in Ayarlar → Görünüş the widgets' colour stood under
// the app's own colour; on an iPhone (no home-screen widgets there) «Gecə» was pressed in the widget part while the app
// itself stayed sand. Now: on an iPhone / in a browser there is no widget part at all; the app's choice is named
// «Tətbiqin rəngi» and turns the app night or sand at once (kept after a restart). The Android app keeps the widget part.
const { open, check, OWNER, seed } = require("../lib");
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const view = async (p) => { await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="view"]'); await p.waitForTimeout(400); };
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const s = await open(OWNER, { db: seed(), lang, userAgent: IPHONE, init: [() => { try { if (!sessionStorage.getItem("o")) { sessionStorage.setItem("o", "1"); localStorage.setItem("ruqya.look2", "sand"); } } catch (e) {} }, null] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      check(/iPhone/.test(await p.evaluate(() => navigator.userAgent)), "an iPhone");
      await view(p);
      const m = await p.textContent("#main");
      check(!(await p.$('[data-act="wlook"]')) && !/Vidcet|Виджет|vidcet|виджет/.test(m), lang + ": no widget part on an iPhone: " + m.slice(0, 300));
      check(/Tətbiqin rəngi|Цвет приложения/.test(m), lang + ": the app's colour is named as such");
      check(!(await p.evaluate(() => document.documentElement.classList.contains("night"))), "sand at first (as on the screenshot)");
      await p.click('[data-act="look"][data-id="night"]'); await p.waitForTimeout(500);
      const n = await p.evaluate(() => ({ night: document.documentElement.classList.contains("night"), bg: getComputedStyle(document.body).backgroundColor, kept: localStorage.getItem("ruqya.look2") }));
      check(n.night && n.kept === "night", lang + ": «Gecə» turns the app night at once: " + JSON.stringify(n));
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
      check(await p.evaluate(() => document.documentElement.classList.contains("night")), lang + ": still night after a restart");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // the Android app: the widget part with its colour stays
  const s = await open(OWNER, { db: seed(), init: [() => { window.RuqyaApp = { setWidgetData() {}, version: () => 99, setLook() {}, canPin: () => true, pinWidget() {} }; }, null] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await view(p);
    check(await p.$('[data-act="wlook"]') && /Vidcet/.test(await p.textContent("#main")), "the Android app keeps the widget colour");
  } finally { await s.close(); }
};
