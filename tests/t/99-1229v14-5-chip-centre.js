// A chip too long for its place («Mütəxəssislər» in Ayarlar on a 360 px phone) took the form style «.two» (a
// two-column grid, aligned at the bottom): its text stood at the lower edge of the button. The text is in the middle. (29.12 (3): smaller letters below 380 px — at 360 it fits now; 300 px measures it)
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const [lang, w] of [["", 300], ["", 360], ["ru", 320]]) {
    const s = await L.open(L.OWNER, { lang, viewport: { width: w, height: 740 } });
    try {
      const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      let n = 0;
      for (const t of ["readers", "stats"]) {
        await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(1000);
        const r = await p.evaluate(() => [...document.querySelectorAll("#top .chip")].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const a = e.getBoundingClientRect(), b = g.getBoundingClientRect(); return { t: e.textContent, two: e.classList.contains("two"), dy: Math.abs(a.top + a.height / 2 - b.top - b.height / 2), dx: Math.abs(a.left + a.width / 2 - b.left - b.width / 2) }; }));
        n += r.filter((x) => x.two).length; r.forEach((x) => check(x.dy <= 2.5 && x.dx <= 2.5, (lang || "az") + " " + w + ": not in the middle: " + JSON.stringify(x)));
      }
      check(lang || w > 300 || n > 0, "a chip too long for its place was measured"); check(!s.errors.length, s.errors.join("; "));
    } finally { await s.close(); }
  }
};
