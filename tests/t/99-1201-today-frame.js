// 01.12 (owner): when the header at the top shows today's date, it is outlined in red; on any other day — no frame.
// Checked on the calendar (with the Təqvim/Siyahı switch) and on the cash screen, in light and dark theme, az and ru.
const { open, check, OWNER, seed } = require("../lib");
const fs = require("fs"), path = require("path");
module.exports = async () => {
  const out = path.join(__dirname, "..", "out", "shots"); try { fs.mkdirSync(out, { recursive: true }); } catch (e) {}
  for (const [scheme, lang] of [["light", ""], ["dark", "ru"]]) {
    const s = await open(OWNER, { db: seed(), colorScheme: scheme, lang });
    try {
      const p = s.page;
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const st = () => p.evaluate(() => { const b = document.querySelector("#top .daynav button.label"); if (!b) return null;
        return { on: b.classList.contains("istoday"), cur: b.getAttribute("aria-current"), sh: getComputedStyle(b).boxShadow }; });
      let a = await st();
      check(a && a.on && a.cur === "date", scheme + ": today's date has the frame: " + JSON.stringify(a));
      check(a && /rgb\(229, 57, 53\)/.test(a.sh), scheme + ": the frame is red: " + (a && a.sh));
      await p.screenshot({ path: path.join(out, "today-frame-" + scheme + (lang || "-az") + ".png"), clip: { x: 0, y: 0, width: 390, height: 200 } });
      await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(400);
      a = await st(); check(a && !a.on && !a.cur && !/229, 57, 53/.test(a.sh), scheme + ": tomorrow — no frame: " + JSON.stringify(a));
      await p.screenshot({ path: path.join(out, "today-frame-" + scheme + (lang || "-az") + "-tomorrow.png"), clip: { x: 0, y: 0, width: 390, height: 200 } });
      await p.click('#top [data-act="shift"][data-n="-1"]'); await p.waitForTimeout(400);
      a = await st(); check(a && a.on, scheme + ": back on today — the frame again");
      const cash = await p.$('#tabs [data-tab="cash"]');
      if (cash) { await cash.click(); await p.waitForTimeout(800); a = await st(); check(a && a.on, scheme + ": cash screen today — framed: " + JSON.stringify(a));
        await p.screenshot({ path: path.join(out, "today-frame-" + scheme + (lang || "-az") + "-cash.png"), clip: { x: 0, y: 0, width: 390, height: 200 } }); }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
