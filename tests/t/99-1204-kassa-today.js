// 04.12 (owner's screenshot, Kassa on «Dünən»): «Bugün» took the round 42 px size and the 22 px font of ‹ › and ran
// under «›». Kassa now has the calendar's head: the small «Bugün» pill under the date next to «Dünən», the big date has
// the whole row and gets smaller (one line) for a long month on a narrow phone. Every width, both looks, az and ru.
const { open, check, seed, OWNER } = require("../lib");
module.exports = async () => {
  for (const clock of ["2026-10-01T09:00:00+04:00", "2026-12-04T09:00:00+04:00"]) for (const w of [320, 360, 390, 430]) for (const [lang, scheme] of [["", "light"], ["ru", "dark"]]) {
    const s = await open(OWNER, { db: seed(), lang, colorScheme: scheme, viewport: { width: w, height: 640 }, clock: new Date(clock).getTime() });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="cash"]'); await p.waitForTimeout(300);
      check(!(await p.locator('#top [data-act="today"]').count()), w + " " + clock.slice(0, 10) + ": no «Bugün» on today");
      await p.click('#top [data-act="shift"][data-n="-1"]'); await p.waitForTimeout(500);
      const r = await p.evaluate(() => {
        const R = (e) => e.getBoundingClientRect(), t = document.querySelector('#top [data-act="today"]'), nx = document.querySelector('#top [data-act="shift"][data-n="1"]'),
          pv = document.querySelector('#top [data-act="shift"][data-n="-1"]'), lb = document.querySelector("#top .daynav .label"), dt = lb.querySelector(".dt");
        const ov = (a, b) => Math.min(R(a).right, R(b).right) - Math.max(R(a).left, R(b).left) > 1 && Math.min(R(a).bottom, R(b).bottom) - Math.max(R(a).top, R(b).top) > 1;
        return { cut: t.scrollWidth > t.clientWidth + 1, tw: R(t).width, fs: parseFloat(getComputedStyle(t).fontSize), ovNext: ov(t, nx) || ov(lb, nx) || ov(t, pv),
          dtFs: parseFloat(getComputedStyle(dt).fontSize), dtLines: Math.round(R(dt).height / parseFloat(getComputedStyle(dt).lineHeight || 30)), dtOut: R(dt).right > R(lb).right + 0.5, txt: t.textContent.trim() };
      });
      const tag = w + " " + (lang || "az") + " " + clock.slice(0, 10) + ": ";
      check(!r.cut && r.tw > 40 && r.fs <= 14, tag + "«" + r.txt + "» whole, its own size: " + JSON.stringify(r));
      check(!r.ovNext, tag + "nothing runs under ‹ ›");
      check(!r.dtOut && r.dtFs >= 20, tag + "the date fits in one line, readable (" + r.dtFs + " px)");
      await p.click('#top [data-act="today"]'); await p.waitForTimeout(400);
      check(!(await p.locator('#top [data-act="today"]').count()) && /Bugün|Сегодня/.test(await p.textContent("#top")), tag + "«Bugün» goes back to today");
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
