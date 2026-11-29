// Owner 29.11: «приложение в 100 раз плавнее, как инста… даже в самых старых андроид». What is checked here:
// 1) a render with nothing changed keeps the drawn screen (no rebuilding of the same HTML: the nodes stay the same);
// 2) back to a tab: its picture is there at once, in the same task as the tap;
// 3) the top bar's sizes taken from the memory are the same as measured afresh (long Russian dates on 320 px);
// 4) the chat is gone: no «Mesajlar» button, no chat requests.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed(), lang: "ru", viewport: { width: 320, height: 700 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    // 1. same data, same screen: the nodes are not rebuilt
    const kept = await p.evaluate(() => { const m = document.getElementById("main"), a = m.firstElementChild, t = document.getElementById("top").firstElementChild;
      document.querySelector('#tabs [data-tab="day"]').click(); document.querySelector('#tabs [data-tab="day"]').click(); return a === m.firstElementChild && t === document.getElementById("top").firstElementChild; });
    check(kept, "a render with nothing changed keeps the drawn nodes");
    // 2. back to a tab: shown in the same task as the tap
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(1200);
    const sync = await p.evaluate(() => { document.querySelector('#tabs [data-tab="stats"]').click();
      const m = document.getElementById("main"); return !!m.querySelector(".stgrid,.card,table,.kpi") && document.querySelector('#tabs [aria-current="page"]').dataset.tab === "stats"; });
    check(sync, "back to «Statistika»: its picture is there in the same task as the tap");
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(800);
    // 3. the top bar: remembered sizes = sizes measured afresh, on several days (some with long month names)
    const sizes = () => p.evaluate(() => [...document.querySelectorAll("#top .daynav .label .wk,#top .chip,#top .withsw .label .dt")].map((e) => [e.style.fontSize, e.style.letterSpacing, e.classList.contains("two")]).join(";"));
    const step = async (n) => { await p.evaluate((n) => document.querySelector('[data-act="shift"][data-n="' + n + '"]').click(), n); await p.waitForTimeout(250); };
    const fresh = [];
    for (let i = 0; i < 6; i++) { fresh.push(await sizes()); await step(1); }
    fresh.push(await sizes());
    // count the measurings on the top bar while going back over days already seen
    await p.evaluate(() => { const d = Object.getOwnPropertyDescriptor(Element.prototype, "scrollWidth"), g = Element.prototype.getBoundingClientRect; window.__m = 0;
      Object.defineProperty(Element.prototype, "scrollWidth", { configurable: true, get() { if (this.closest && this.closest("#top")) { window.__m++; (window.__st = window.__st || []).push(new Error().stack.split("\n").slice(1, 4).join("|")); } return d.get.call(this); } });
      Element.prototype.getBoundingClientRect = function () { if (this.closest && this.closest("#top")) { window.__m++; (window.__st = window.__st || []).push(new Error().stack.split("\n").slice(1, 4).join("|")); } return g.call(this); }; });
    // only what the tap itself measures (the days ahead are drawn and measured later, when the phone is idle)
    let meas = 0;
    for (let i = 6; i > 0; i--) { meas += await p.evaluate(() => { window.__m = 0; document.querySelector('[data-act="shift"][data-n="-1"]').click(); return window.__m; }); await p.waitForTimeout(250);
      check((await sizes()) === fresh[i - 1], "back on day -" + (7 - i) + ": the sizes from memory are the measured ones"); }
    check(meas === 0, "days already seen: the top bar is not measured again (" + meas + " measurings) " + await p.evaluate(() => (window.__st || []).slice(0, 2).join(" ## ")));
    // the remembered sizes are right ones: nothing cut on the bar
    const cut = await p.evaluate(() => { const lb = document.querySelector("#top .withsw .label"), cv = lb && (lb.querySelector(".cv") || lb.querySelector(".dt")); return cv ? cv.getBoundingClientRect().right > lb.getBoundingClientRect().right - 1 : false; });
    check(!cut, "the date is not cut on the bar");
    // 4. no chat
    check(!(await p.locator('#tabs [data-tab="chat"]').count()), "no «Mesajlar» button");
    check(!s.reqs || !s.reqs.some((u) => /chat_messages/.test(u)), "no chat requests");
    check(await p.evaluate(() => !/chat_messages/.test(document.documentElement.innerHTML)), "nothing about the chat in the page");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
