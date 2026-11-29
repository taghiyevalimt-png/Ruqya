// 29.11 (bug hunt «errors that may come in the future»): the date bar shows the year of another year as an Azerbaijani
// ordinal, and the ending depends on the last number word: «2027-ci il», «2029-cu il», «2030-cu il», «2033-cü il»,
// «2036-cı il». It was «-ci» for every year. Russian: «2029 год». Checked by stepping over New Year with the clock there.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  for (const [clk, want, lang] of [["2026-12-30T08:00:00Z", "2027-ci il", ""], ["2028-12-30T08:00:00Z", "2029-cu il", ""], ["2029-12-30T08:00:00Z", "2030-cu il", ""],
                                    ["2032-12-30T08:00:00Z", "2033-cü il", ""], ["2035-12-30T08:00:00Z", "2036-cı il", ""], ["2028-12-30T08:00:00Z", "2029 год", "ru"]]) {
    const s = await open(OWNER, { db: seed(), clock: clk, lang, viewport: { width: 390, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
      for (let i = 0; i < 3; i++) { await p.click('[data-act="shift"][data-n="1"]'); await p.waitForTimeout(200); }
      const sub = await p.evaluate(() => (document.querySelector("#top .dsub small") || {}).textContent || "");
      check(sub.trim() === want, clk.slice(0, 10) + " +3 days: «" + want + "» on the date bar, got «" + sub + "»");
      // back in this year: no year at all
      for (let i = 0; i < 3; i++) { await p.click('[data-act="shift"][data-n="-1"]'); await p.waitForTimeout(150); }
      await p.click('[data-act="shift"][data-n="-1"]'); await p.waitForTimeout(200);
      const sub2 = await p.evaluate(() => (document.querySelector("#top .dsub small") || {}).textContent || "");
      check(!sub2.trim(), "a day of this year shows no year: «" + sub2 + "»");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
