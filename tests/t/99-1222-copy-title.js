// 22.12: «Kopyala» of a finished week / month / day opened with ‹ was titled «Bu həftə / Bu ay / Bugün».
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed(), clock: "2026-12-22T10:00:00Z" });
  try { const p = s.page; await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]');
    const out = [];
    for (const [sec, nav] of [["cweek", "st-wnav"], ["cmonth", "st-mnav"], ["today", "st-tday"]]) {
      await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(300);
      await p.click('[data-act="' + nav + '"][data-n="-1"]'); await p.waitForTimeout(500);
      const head = await p.evaluate(() => document.querySelector("#main .sthead").innerText.replace(/\s+/g, " "));
      await p.click('[data-st^="big-"] [data-act="st-copy-t"]'); await p.waitForTimeout(300);
      out.push([sec, head, (await p.evaluate(() => navigator.clipboard.readText())).split("\n")[0]]);
    }
    check(!/^Bu həftə/.test(out[0][2]), "last week's copy is titled: " + out[0][2]);
    check(!/^Bu ay/.test(out[1][2]), "last month's copy: " + out[1][2]);
    check(!/^Bugün/.test(out[2][2]), "yesterday's copy: " + out[2][2]);
  } finally { await s.close(); }
};
