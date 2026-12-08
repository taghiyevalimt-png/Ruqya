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
      check(g.n === 7 && g.on.length === 1 && g.on[0] === t && g.today === 1, tag + "the week strip: 7 days, today open: " + JSON.stringify(g));
      check(g.min >= 44 && g.h >= 44, tag + "each day a finger wide: " + g.min + "×" + g.h);
      check(g.dn && g.dn[0] === String(+t.slice(8)) && /Noto Serif/.test(g.dn[2]) && g.dn[1] > g.dm[0] * 1.3 && g.dm[1] === "italic" && !g.cut, tag + "the day's number big in the serif, the month in italics, nothing cut: " + JSON.stringify([g.dn, g.dm, g.cut]));
      // a tap on another day opens it
      const other = await p.evaluate(() => [...document.querySelectorAll("#top .wstrip .wsd")].find((b) => b.getAttribute("aria-pressed") !== "true").dataset.d);
      await p.click('#top .wstrip [data-d="' + other + '"]'); await p.waitForTimeout(700);
      check(await p.evaluate(() => document.querySelector('#top .wstrip [aria-pressed="true"]').dataset.d) === other && await p.getAttribute("#cal", "data-d") === other, tag + "a tap opens that day: " + other);
      await p.click('#top .wstrip [data-d="' + t + '"]'); await p.waitForTimeout(700);
      await p.click("#cal .ev >> nth=0"); await p.locator("#sheet .vtime").waitFor();
      const vt = await p.evaluate(() => { const e = document.querySelector("#sheet .vtime"); return [e.textContent.trim(), getComputedStyle(e).fontFamily, parseFloat(getComputedStyle(e).fontSize)]; });
      check(/^\d{2}:\d{2}$/.test(vt[0]) && /Noto Serif/.test(vt[1]) && vt[2] >= 36, tag + "the booking's time big in its window: " + JSON.stringify(vt));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
