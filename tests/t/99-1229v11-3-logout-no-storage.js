// 29.12: a phone whose storage takes no more writes keeps the sign-in in memory. «Çıxış» without internet removed only the stored
// one: the library still had it and, on the next return to the app, the person who had left was signed in again.
const { open, check, OWNER, seed, tokenKey } = require("../lib");
module.exports = async () => {
  const s = await open(null, { db: seed(), init: [(k) => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (a, v) { if (a === k) throw new DOMException("full", "QuotaExceededError"); return o.call(this, a, v); }; }, tokenKey] });
  try {
    const p = s.page;
    await p.waitForSelector("#l-mail", { timeout: 15000 }); await p.fill("#l-mail", "owner@ruqya.az"); await p.fill("#l-pass", "x"); await p.click('[data-act="login"]');
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = document.querySelector('[data-act="set-sec"][data-id="acc"]'); if (b) b.click(); }); await p.waitForTimeout(300);
    s.ctl.offline = true; await p.click('[data-act="logout"]'); await p.waitForSelector("#l-mail", { timeout: 30000 });
    s.ctl.offline = false;
    await p.evaluate(() => { const v = (h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => h ? "hidden" : "visible" }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("visibilitychange")); }; v(true); setTimeout(() => v(false), 300); });
    await p.waitForTimeout(3000);
    check(await p.evaluate(() => !!document.querySelector("#l-mail") && document.querySelector("#tabs").hidden), "still signed out after coming back to the app");
  } finally { await s.close(); }
};
