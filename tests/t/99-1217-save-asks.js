// 17.12 (3), risk: on Android 5–9 «Telefona yüklə» (Excel / PDF) could not save at all (MediaStore Downloads is
// Android 10+). Now the app asks where to save (the phone's «save as» screen) and tells the result later through
// window.ruqyaSaved("ok" | "cancel" | "error"); the bridge says so with saveAsks(). The page must not claim «written to
// Downloads» before the person has chosen. Android 10+ (saveAsks false or missing — older APK) works as before.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const flow = async (asks) => {
    const s = await L.open(L.OWNER, { viewport: { width: 390, height: 844 }, init: [(asks) => {
      window.__saved = [];
      window.RuqyaApp = { setWidgetData: () => {}, version: () => 6, widgetCount: () => 0,
        saveFile: (n, b) => { window.__saved.push(n); return true; } };
      if (asks !== null) window.RuqyaApp.saveAsks = () => asks;
    }, asks] });
    const tag = "saveAsks=" + asks + ": ";
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(2000);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
      await p.click('[data-act="xls"]'); await p.locator('#sheet [data-act="xls-save"]').waitFor({ timeout: 20000 });
      await p.click('#sheet [data-act="xls-save"]'); await p.waitForTimeout(600);
      const saved = await p.evaluate(() => window.__saved.slice());
      check(saved.length === 1 && /\.xlsx$/.test(saved[0]), tag + "the file goes to the app: " + JSON.stringify(saved));
      const body = async () => p.evaluate(() => document.body.innerText);
      if (asks) {
        check(!/Yükləmələr/.test(await body()), tag + "no «written to Downloads» before the person chose where");
        await p.evaluate(() => window.ruqyaSaved("ok")); await p.waitForTimeout(200);
        check(/Fayl yazıldı\./.test(await body()), tag + "«Fayl yazıldı.» after the app wrote it");
        await p.evaluate(() => window.ruqyaSaved("cancel")); await p.waitForTimeout(200);
        check(!/Faylı yazmaq olmadı/.test(await body()), tag + "cancelled «save as» — no error");
        await p.evaluate(() => window.ruqyaSaved("error")); await p.waitForTimeout(200);
        check(/Faylı yazmaq olmadı/.test(await body()), tag + "a failed write is told");
      } else {
        check(/Yükləmələr/.test(await body()), tag + "Android 10+: «written to Downloads» right away, as before");
      }
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  };
  await flow(true);
  await flow(false);
  await flow(null);
};
