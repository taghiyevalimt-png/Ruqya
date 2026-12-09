// 09.12 (owner, from the mock-up «Paris+»: «Editorial»): a magazine cover — the day's number big in the serif and the
// month in italics, the week as a strip under the date (weekday + number; a tap opens that day; the open day brass,
// today with a dot); a booking's window shows its time big in the serif.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const s = await L.open(L.OWNER, { db: L.seed(), lang, viewport: { width: 360, height: 760 } });
    try {
      const p = s.page, tag = (lang || "az") + ": "; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => { const bs = [...document.querySelectorAll("#top .wstrip .wsd")], dn = document.querySelector("#top .daynav .dt .dn"), dm = document.querySelector("#top .daynav .dt .dm");
        return { n: bs.length, on: bs.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.d), today: bs.filter((b) => b.classList.contains("tday")).length,
          min: Math.min(...bs.map((b) => b.getBoundingClientRect().width)), h: Math.min(...bs.map((b) => b.getBoundingClientRect().height)),
          dn: dn && [dn.textContent, parseFloat(getComputedStyle(dn).fontSize), getComputedStyle(dn).fontFamily], dm: dm && [parseFloat(getComputedStyle(dm).fontSize), getComputedStyle(dm).fontStyle],
          cut: (() => { const l = document.querySelector("#top .daynav .label"); return l.scrollWidth > l.clientWidth + 1; })() }; });
      const t = L.bakuToday();
      // 09.12 (owner): the week strip is gone — «можно же просто нажать на 9 декабря и оттуда уже выбрать»
      check(g.n === 0, tag + "no week strip under the date: " + g.n);
      check(g.dn && g.dn[0] === String(+t.slice(8)) && /Noto Serif/.test(g.dn[2]) && g.dn[1] > g.dm[0] * 1.3 && g.dm[1] === "italic" && !g.cut, tag + "the day's number big in the serif, the month in italics, nothing cut: " + JSON.stringify([g.dn, g.dm, g.cut]));
      await p.click("#cal .ev >> nth=0"); await p.locator("#sheet .vtime").waitFor();
      const vt = await p.evaluate(() => { const e = document.querySelector("#sheet .vtime"); return [e.textContent.trim(), getComputedStyle(e).fontFamily, parseFloat(getComputedStyle(e).fontSize)]; });
      check(/^\d{2}:\d{2}$/.test(vt[0]) && /Noto Serif/.test(vt[1]) && vt[2] >= 36, tag + "the booking's time big in its window: " + JSON.stringify(vt));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
