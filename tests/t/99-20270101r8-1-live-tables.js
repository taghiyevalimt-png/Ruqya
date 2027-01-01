// 01.01.2027 (r8): as many people and bookings as in life (nine specialists, 30–60 bookings a day, tests/live-data.js).
// Before: a month of «Kim neçə seans yazıb» was 7–38 px wider than the phone for an admin and up to 99 px for an agent («Cəmi» cut), the
// three-digit totals stood together as one number; «Abdullayev-a» was broken by letters in the calendar; on a 430 px phone
// «Yeni qəbul yaz» of the patient's window stood in three lines.
const { open, check, OWNER, AGENT } = require("../lib");
const { live, CLOCK } = require("../live-data");
const { PROBE } = require("../live-scan");
module.exports = async () => {
  for (const [who, lang] of [[OWNER, "ru"], [OWNER, ""], [AGENT, "ru"]]) {
    const s = await open(who, { db: live(), clock: CLOCK, lang, viewport: { width: 430, height: 800 } }), p = s.page, tag = (who === OWNER ? "admin " : "agent ") + (lang || "az") + " ";
    const size = async (w) => { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(700); };
    try {
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(900);
      for (const w of [430, 390, 320]) { await size(w); const bad = (await p.evaluate("(" + PROBE + ")({})")).filter((x) => /^BROKEN/.test(x)); check(!bad.length, tag + w + " px: names broken inside a word in the calendar: " + bad.join(" ")); }
      await p.click('#tabs [data-tab="stats"]');
      for (const sec of ["today", "cweek", "cmonth"]) { await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(700);
        for (const w of [430, 390, 375, 360, 320]) { await size(w);
          const r = await p.evaluate(() => { const e = document.querySelector('[data-st^="sess-"] .sttw'), b = [...e.querySelectorAll("tfoot td")].slice(1).map((c) => { const g = document.createRange(); g.selectNodeContents(c); return g.getBoundingClientRect(); });
            let run = 0; for (let i = 1; i < b.length; i++) if (b[i].left - b[i - 1].right < 2 && Math.abs(b[i].top - b[i - 1].top) < 8) run++;   // side by side without a space
            return { cols: b.length, over: Math.max(...[...document.querySelectorAll("#main .sttw")].map((x) => x.scrollWidth - x.clientWidth)), run }; });
          check((sec !== "cmonth" || r.cols === 10) && r.over <= 1 && !r.run, tag + w + " px " + sec + ": every table fits, its totals stand apart: " + JSON.stringify(r)); } }
      if (who === OWNER && !lang) { await size(430); await p.click('#tabs [data-tab="patients"]'); await p.locator("#plist [data-act=patient]").first().click(); await p.locator('#sheet [data-act="repeat"]').waitFor(); await p.waitForTimeout(600);
        for (const w of [430, 768]) { await size(w); const h = await p.locator('#sheet [data-act="repeat"]').evaluate((e) => e.getBoundingClientRect().height); check(h < 60, w + " px: «Yeni qəbul yaz» in one line: " + h); } }
      check(!s.errors.length, s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
