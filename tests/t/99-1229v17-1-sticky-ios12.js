// 29.12 (old browsers): Safari before 13 — iOS 12, the last system of the iPhone 5s / 6 — knows «position:sticky» only as
// «-webkit-sticky» (webkit bug 196962). Every such line of the style sheet had the plain form only, so on those iPhones it
// was dropped: the row of the specialists' names (under the day) was out of sight until the day was scrolled to its end, the hours stood at the wrong side of the calendar (their
// column was no longer the box they are placed in) and «Yaz» of the booking window was not kept at its bottom.
// (1) static: the prefixed form stands before every plain one; (2) the page is drawn with the style sheet as Safari 12
// reads it (plain form dropped, prefixed form understood): names stay in sight, hours at the left, «Yaz» in sight.
const L = require("../lib"), fs = require("fs"), path = require("path");
const { check } = L;
module.exports = async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
  const css = html.slice(html.indexOf("\n<style>") + 8, html.indexOf("</style>", html.indexOf("\n<style>"))).replace(/\/\*[\s\S]*?\*\//g, "");
  const plain = (css.match(/position:\s*sticky/g) || []).length, both = (css.match(/position:-webkit-sticky;position:sticky/g) || []).length;
  const as12 = css.replace(/position:\s*sticky;?/g, "").replace(/-webkit-sticky/g, "sticky");
  const s = await L.open(L.OWNER, { db: L.seed(), touch: true, viewport: { width: 320, height: 568 } });
  try {
    const p = s.page;
    await p.waitForSelector("#cal .ev", { timeout: 15000 });
    await p.evaluate((c) => { const n = new CSSStyleSheet(); n.replaceSync(c); [].forEach.call(document.querySelectorAll("style"), (x) => { x.sheet.disabled = true; }); document.adoptedStyleSheets = [n]; }, as12);
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const c = document.getElementById("cal"), b0 = c.getBoundingClientRect(); c.scrollTop = 200;
      const b1 = c.getBoundingClientRect(), h = c.querySelector(".cal-foot").getBoundingClientRect(), a = c.querySelector(".axis span").getBoundingClientRect();
      return { scrolled: c.scrollTop, names: Math.round(h.bottom - b1.bottom), hours: Math.round(a.right - b0.left) };
    });
    check(r.scrolled > 50, "the day is long enough to scroll: " + JSON.stringify(r));
    const bad = [];
    if (r.names > 3) bad.push("the names under the day are out of sight: " + JSON.stringify(r));
    if (r.hours > 60) bad.push("the hours are not at the left side: " + JSON.stringify(r));
    await p.click("#fab"); await p.waitForSelector('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
    const y = await p.evaluate(() => { const el = document.getElementById("sheet"); el.scrollTop = 0; const q = document.querySelector('#sheet [data-act="save-appt"]').getBoundingClientRect(); return { bottom: Math.round(q.bottom), screen: innerHeight, long: el.scrollHeight > el.clientHeight + 40 }; });
    if (y.long && y.bottom > y.screen) bad.push("«Yaz» is not kept in sight: " + JSON.stringify(y));
    check(!bad.length, "as Safari 12 draws it: " + bad.join(" | "));
    check(plain > 0 && plain === both, "every position:sticky has -webkit-sticky before it: " + both + " of " + plain);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
