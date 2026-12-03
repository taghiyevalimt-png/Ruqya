// 30.11 (bug hunt): the bookings head on real phone widths, every weekday. «ÇƏRŞƏNBƏ AXŞAMI» / «BAZAR ERTƏSİ» in spaced
// capitals went down to 7.5 px even on a 375 px iPhone (unreadable); now the capitals stop at 9.5 px and then the
// weekday is written in ordinary letters. The date's own fitting guessed from the ▼ alone, so a ▼ just past the edge
// made the date 13 px; it now measures the date with the ▼. Phones up to 399 px get the compact view switch.
const { open, seed, OWNER, check } = require("../lib");
module.exports = async () => {
  for (const [lang, scheme] of [["", "light"], ["ru", "dark"]]) for (const w of [320, 360, 375, 390]) {
    // 04.12: the sizes below were measured on 30.11 («30 noyabr»); the week starts there so a longer month name
    // («10 декабря») does not fail the test as soon as December comes (it fits at a smaller size, never cut)
    const s = await open(OWNER, { db: seed(), lang, colorScheme: scheme, viewport: { width: w, height: 700 }, clock: new Date("2026-11-30T09:00:00+04:00").getTime() });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const seen = {};
      for (let d = 0; d < 7; d++) {
        if (d) { await p.click('[data-act="shift"][data-n="1"]'); await p.waitForTimeout(350); }
        const r = await p.evaluate(() => { const lb = document.querySelector(".withsw .label"), wk = lb.querySelector(".wk"), dt = lb.querySelector(".dt"), cv = lb.querySelector(".cv");
          const R = lb.getBoundingClientRect().right;
          return { wk: wk.firstChild.textContent, wkFs: parseFloat(getComputedStyle(wk).fontSize), wkCut: wk.scrollWidth > wk.clientWidth + 1,
            dtFs: parseFloat(getComputedStyle(dt).fontSize), dtCut: dt.getBoundingClientRect().right > R + 0.5,
            cvCut: !!(cv && cv.offsetWidth) && cv.getBoundingClientRect().right > R + 0.5, sw: document.querySelector("#top .vsw2").getBoundingClientRect().width };
        });
        const tag = w + " " + (lang || "az") + " " + scheme + " «" + r.wk + "»: ";
        seen[r.wk] = 1;
        check(!r.wkCut && r.wkFs >= (w <= 320 ? 8.5 : 9.5), tag + "weekday whole and readable (" + r.wkFs + " px)");
        check(!r.dtCut && !r.cvCut, tag + "date and ▼ whole");
        // measured 30.11 (before → after) for «30 noyabr»: 375 px 13.9 → 19, 390 px 16.9 → 22; 320/360 unchanged (15–16)
        check(r.dtFs >= ({ 320: 15, 360: 15, 375: 18, 390: 21 })[w], tag + "the date is not shrunk too far (" + r.dtFs + " px)");
        if (w <= 399) check(r.sw <= 132, tag + "compact view switch (" + Math.round(r.sw) + " px)");
      }
      check(Object.keys(seen).length === 7, w + " " + (lang || "az") + ": all seven weekdays seen");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
