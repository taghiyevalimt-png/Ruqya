// 29.12: a new version is out and the line breaks (or the site answers 503) while the new page is being loaded: the app was
// replaced by the browser's «no internet» page (iPhone Home Screen: no button to try again). Now the page is downloaded first,
// the app stays usable meanwhile, a form opened meanwhile is not thrown away, and the update comes when the line is back.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const how of ["cut", "503"]) {
    const s = await L.open(L.AGENT);
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
      let mode = how, asked = 0, let_go = null;
      const isNew = (u) => u.href.replace(/[?#].*$/, "") === s.base && /[?&]v=20991231235959/.test(u.href);
      await s.context.route(isNew, async (r) => { asked++; if (mode === "cut") return r.abort("connectionreset"); if (mode === "503") return r.fulfill({ status: 503, contentType: "text/html", body: "<h1>503</h1>" }); if (mode === "slow") await new Promise((ok) => { let_go = ok; }); return r.continue(); });
      await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, contentType: "text/plain", body: "20991231235959\n" }));
      const wake = async () => { for (const h of [true, false]) await p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h).catch(() => {}); };
      const alive = () => p.evaluate(() => !!window.ruqyaOpen && !!document.querySelector("#cal")).catch(() => false);
      for (let k = 0; k < 3; k++) { await wake(); await p.waitForTimeout(900); }
      check(asked >= 1, how + ": the new page was asked for");
      check(await alive(), how + ": the app is still on the screen: " + p.url());
      if (how === "cut") {
        // a slow line: a form opened while the new page is coming in stays, with its typing
        mode = "slow"; await wake(); for (let i = 0; i < 40 && !let_go; i++) await p.waitForTimeout(100);
        check(!!let_go, "slow: the new page is on its way");
        await p.click("#fab"); await p.locator("#f-name").waitFor({ timeout: 5000 }); await p.fill("#f-name", "Yazılan Ad"); await p.evaluate(() => document.activeElement.blur());
        mode = "ok"; let_go(); await p.waitForTimeout(2000);
        check(await p.locator("#f-name").count() === 1 && await p.inputValue("#f-name") === "Yazılan Ad", "slow: the form opened meanwhile stays");
        await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500);
      }
      mode = "ok"; await wake();
      await p.waitForFunction(() => /[?&]v=20991231235959/.test(location.search) && !!document.querySelector("#cal"), null, { timeout: 20000 }).catch(() => {});
      check(/[?&]v=20991231235959/.test(p.url()), how + ": the line is back: the new version is opened: " + p.url());
    } finally { await s.close(); }
  }
};
