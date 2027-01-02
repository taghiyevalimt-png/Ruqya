// 02.01.2027: «Pasiyentlər» scrolled down, then a name typed in the search above: the list stayed where it was scrolled to, so of sixty
// «Aynur» the last ones were seen and the first (the newest) stood out of sight. Every search now shows its first find.
const { open, check, OWNER } = require("../lib"), { live, CLOCK } = require("../live-data");
module.exports = async () => {
  const s = await open(OWNER, { db: live(), clock: CLOCK }), p = s.page, w = (n) => p.waitForTimeout(n); p.setDefaultTimeout(15000);
  const down = () => p.evaluate(() => { const m = document.querySelector("#main"); m.scrollTop = 3000; return m.scrollTop; }), top = () => p.evaluate(() => document.querySelector("#main").scrollTop);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.click('#tabs [data-tab="patients"]'); await p.waitForFunction(() => document.querySelectorAll("#plist .prow").length > 100); await w(2500);
    check(await down() > 2500, "scrolled down"); await p.fill("#q", "ayn"); await w(700);
    const r = await p.evaluate(() => { const t = document.querySelector("#main").getBoundingClientRect(), e = document.querySelector("#plist .prow"), b = e.getBoundingClientRect(); return { n: document.querySelectorAll("#plist .prow").length, seen: b.top >= t.top && b.bottom <= t.bottom, name: e.textContent }; });
    check(r.n > 20 && /Aynur/.test(r.name) && r.seen, "the first one found is on the screen: " + JSON.stringify(r));
    // the same text again (a redraw) does not take away the place of somebody who reads on
    await down(); const y = await top(); await p.evaluate(() => document.querySelector("#q").dispatchEvent(new Event("input", { bubbles: true }))); await w(600); check(y > 0 && Math.abs(await top() - y) < 3, "nothing new typed: the place stays " + [y, await top()]);
    check(!s.errors.length, "page errors: " + s.errors);
  } finally { await s.close(); }
};
