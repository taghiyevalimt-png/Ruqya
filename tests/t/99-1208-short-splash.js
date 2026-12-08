// 08.12 (owner, screenshot of the opening): «the opening animation twice as short». The logo stayed at least 2 s
// (and faded 0.55 s, the app came in 0.65 s); now the app is shown after about 1 s (never sooner than the logo has come
// in), the logo fades in 0.28 s and is removed shortly after.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER, { db: seed() });
  try {
    const p = s.page;
    const r = await p.evaluate(() => new Promise((res) => { const t0 = performance.timeOrigin + performance.now(), nav = performance.timeOrigin;
      const tick = () => { if (document.documentElement.classList.contains("ready")) { const sp = document.getElementById("splash");
          res({ ready: Date.now() - nav, fade: sp ? getComputedStyle(sp).transitionDuration : "", app: getComputedStyle(document.querySelector(".app")).transitionDuration }); }
        else setTimeout(tick, 20); }; tick(); }));
    check(r.ready >= 900 && r.ready <= 1600, "the app is shown after about 1 s (it was ≥ 2 s): " + r.ready + " ms");
    check(/^0\.28s/.test(r.fade), "the logo fades in 0.28 s: " + r.fade);
    await p.waitForTimeout(900);
    check(!(await p.$("#splash")), "the logo is gone soon after");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
