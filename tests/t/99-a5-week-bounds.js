// Audit 5, mutation check M5-11: the week is pinned (Baku time). Owner 19.12: the week is SATURDAY–FRIDAY now (it was
// Friday–Thursday). Fixed dates, so the boundaries are exact: Friday 23:59 and Saturday 00:00 in Baku, a year change and
// 29 February; and «Keçən həftə» (the last finished week) changes after Friday 23:59.
const { open, check, OWNER, seed } = require("../lib");
const cases = [
  ["2026-11-22T08:00:00Z", "21 noyabr – 27 noyabr 2026", "14 noyabr – 20 noyabr 2026"],   // Sunday
  ["2026-11-27T19:59:00Z", "21 noyabr – 27 noyabr 2026", "14 noyabr – 20 noyabr 2026"],   // Friday 23:59 in Baku
  ["2026-11-27T20:00:00Z", "28 noyabr – 4 dekabr 2026", "21 noyabr – 27 noyabr 2026"],    // Saturday 00:00 in Baku
  ["2026-12-19T08:00:00Z", "19 dekabr – 25 dekabr 2026", "12 dekabr – 18 dekabr 2026"],   // Saturday 19.12, the day of the change
  ["2027-01-02T06:00:00Z", "2 yanvar – 8 yanvar 2027", null],                             // Saturday, new year
  ["2028-02-29T06:00:00Z", "26 fevral – 3 mart 2028", null],                              // 29 February (Tuesday)
];
module.exports = async () => {
  for (const [clock, want, last] of cases) {
    const s = await open(OWNER, { db: seed(), clock });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(300);
      const t = (await p.textContent("#main")).replace(/\s+/g, " ");
      check(t.indexOf(want) >= 0, clock + ": «Bu həftə» is " + want + ": " + t.slice(0, 90));
      if (last) {
        await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await p.waitForTimeout(600);
        const t2 = (await p.textContent("#main")).replace(/\s+/g, " ");
        check(t2.indexOf(last) >= 0 && /şənbə – cümə/.test(t2), clock + ": «Keçən həftə» is " + last + ", «şənbə – cümə»: " + t2.slice(0, 120));
      }
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
