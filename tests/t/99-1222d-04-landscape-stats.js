// 22.12: a phone on its side: the head of «Statistika» left 11 px (568×320) / 95 px (740×360) for the numbers.
const { open, check, OWNER } = require("../lib");
module.exports = async () => {
  const bad = [];
  for (const [width, height, min] of [[568, 320, 90], [740, 360, 130]]) {
    const s = await open(OWNER, { viewport: { width, height }, touch: true });
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1000); await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(700);
      const v = await p.evaluate(() => Math.round(document.getElementById("tabs").getBoundingClientRect().top - document.getElementById("main").getBoundingClientRect().top)); if (v < min) bad.push(width + "×" + height + ": " + v + " px");
    } finally { await s.close(); }
  }
  check(!bad.length, "room for the statistics: " + bad.join(", "));
};
