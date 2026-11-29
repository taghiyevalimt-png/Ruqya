// 29.11 (bug hunt): the next day slides in for 0.26 s; drawing the neighbour days ahead (when the phone is idle) took
// the calendar out of the page for a moment and cut that slide short. Now the days ahead wait until the slide is over,
// the calendar stays the same element during the slide, and they are still drawn afterwards. A change of the look
// (light / dark) drops the kept pictures (their sizes were measured in the other look).
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed(), viewport: { width: 390, height: 760 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3000);
    for (const n of [1, 1, -1]) {
      const r = await p.evaluate((n) => new Promise((res) => {
        document.querySelector('[data-act="shift"][data-n="' + n + '"]').click();
        const c0 = document.getElementById("cal"), t0 = performance.now(), log = [];
        const tick = () => { const c = document.getElementById("cal"), dt = performance.now() - t0;
          log.push({ dt: Math.round(dt), same: c === c0, on: !!c && document.contains(c), cls: c ? c.className : "" });
          if (dt < 230) setTimeout(tick, 10); else res({ log, slid: /\binR|inL\b/.test(c0.className) || log.some((x) => /inR|inL/.test(x.cls)) }); };
        tick(); }), n);
      const broken = r.log.filter((x) => !x.same || !x.on || !/\b(inR|inL)\b/.test(x.cls));
      check(r.slid && !broken.length, "day " + n + ": the slide runs whole, same calendar, still sliding at " + JSON.stringify(broken[0] || {}));
      await p.waitForTimeout(900);
    }
    // the days ahead are still drawn after the slide: the next tap is a ready picture (same element moved back in)
    await p.waitForTimeout(1500);
    const ready = await p.evaluate(() => { const before = document.getElementById("cal"); document.querySelector('[data-act="shift"][data-n="1"]').click(); const after = document.getElementById("cal"); return after && after !== before && after.dataset.d; });
    check(!!ready, "after the slide the next day was drawn ahead: " + ready);
    // a change of look drops the kept pictures
    await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
    const look = p.locator('[data-act="look"]').first();
    if (await look.count()) {
      await p.click('[data-act="look"][data-id="sand"]').catch(() => {}); await p.waitForTimeout(300);
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(600);
      const fresh = await p.evaluate(() => { const lb = document.querySelector("#top .withsw .label"), cv = lb && (lb.querySelector(".cv") || lb.querySelector(".dt")); return cv ? cv.getBoundingClientRect().right <= lb.getBoundingClientRect().right + 1 : true; });
      check(fresh, "after a change of look the date fits its place");
    }
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
