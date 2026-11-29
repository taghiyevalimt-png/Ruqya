// Owner 29.11 22:54 (screenshots of the bookings head): «Кнопку и надпись "bugün" здесь полностью убери, она не нужна».
// The bookings head has no «Bugün»: not the word under today's date, not the button under another day (Azerbaijani
// and Russian). The year of another year stays. Back to today: the month window (▼) has «Bugün». Kassa is unchanged.
const { open, check, OWNER, AGENT, seed } = require("../lib");
module.exports = async () => {
  for (const [who, lang] of [[OWNER, ""], [AGENT, "ru"]]) {
    const s = await open(who, { db: seed(), lang, viewport: { width: 390, height: 800 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const head = () => p.evaluate(() => ({ txt: document.getElementById("top").innerText, tdy: document.querySelectorAll('#top .tdy, #top [data-act="today"]').length, dsub: document.querySelectorAll("#top .dsub").length }));
      const tag = lang || "az";
      let h = await head();
      check(!/Bugün|Сегодня/.test(h.txt) && !h.tdy && !h.dsub, tag + " today: no «Bugün» word or button on the head: " + JSON.stringify(h));
      for (const n of [1, 1, -1, -1, -1]) {
        await p.click('[data-act="shift"][data-n="' + n + '"]'); await p.waitForTimeout(250);
        h = await head(); check(!/Bugün|Сегодня/.test(h.txt) && !h.tdy, tag + " another day: no «Bugün» button: " + JSON.stringify(h));
      }
      // the list view has the same head
      await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(300);
      h = await head(); check(!/Bugün|Сегодня/.test(h.txt) && !h.tdy, tag + " list view: no «Bugün»");
      await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
      // back to today from the month window
      await p.click('#top [data-act="month"]'); await p.waitForTimeout(600);
      const back = p.locator('#sheet [data-act="m-pick"]', { hasText: lang ? "Сегодня" : "Bugün" });
      check(await back.count() === 1, tag + " the month window has «Bugün»");
      await back.click(); await p.waitForTimeout(500);
      const d = await p.evaluate(() => (document.getElementById("cal") || {}).dataset?.d);
      const t = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
      check(d === t, tag + " «Bugün» in the month window goes back to today: " + d);
      // Kassa keeps its own head (not asked to change)
      if (who === OWNER) {
        await p.click('#tabs [data-tab="cash"]'); await p.waitForTimeout(500);
        check(/Bugün/.test(await p.innerText("#top")), "Kassa still says «Bugün» for today");
      }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
