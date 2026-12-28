// 28.12: a new version loads by itself while tomorrow is on the screen: the calendar jumped to today without a word (a booking of
// tomorrow «vanished»). The day looked at stays. A form open with typing in it is still never reloaded.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT);
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
    let loads = 0; p.on("load", () => loads++);
    await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(500);
    const day = () => p.evaluate(() => { const c = document.querySelector("#cal"); return c && c.dataset.d; });
    check(await day() === L.bakuToday(1), "tomorrow is on the screen");
    await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, contentType: "text/plain", body: "20991231235959\n" }));
    const wake = async () => { for (const h of [true, false]) await p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h).catch(() => {}); };
    await p.click("#fab"); await p.locator("#f-name").waitFor(); await p.fill("#f-name", "Yazılan Ad"); await p.evaluate(() => document.activeElement.blur()); await wake(); await p.waitForTimeout(1500);
    check(loads === 0 && await p.inputValue("#f-name") === "Yazılan Ad", "an open form is not reloaded");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500); await wake();
    for (let i = 0; i < 40 && loads < 2; i++) await p.waitForTimeout(250);   // the mock keeps serving the old page: two tries, then it stops
    await p.locator("#cal").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    check(loads >= 1 && loads <= 2, "reloaded for the new version, at most twice: " + loads);
    check(await day() === L.bakuToday(1), "still tomorrow after the update: " + await day());
    check(/Yazılan Ad/.test(await p.textContent("#main")), "the typing put aside is offered after the update");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
