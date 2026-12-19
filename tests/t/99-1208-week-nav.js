// 08.12 (owner, queue item 19): «Keçən həftə» and «Keçən ay» are no longer buttons in Statistika. «Bu həftə» ‹ shows
// the last finished week (the same table «Keçən həftə» had), ‹ again the week before; › comes forward and at last back
// to «Bu həftə» (its › is off). The same for «Bu ay» ↔ the finished months, and inside «Qeydiyyat» (its period
// buttons: Bugün · Bu həftə · Bu ay). The «Bu həftə» button stays lit while a finished week is shown.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const s = await open(OWNER, { db: seed(), lang, clock: "2026-12-08T09:00:00Z" });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400);
      const secs = await p.$$eval('#top [data-act="st-sec"]', (b) => b.map((x) => x.dataset.id));
      check(secs.slice(0, 3).join() === "today,cweek,cmonth" && !secs.includes("week") && !secs.includes("month"), lang + ": Bugün · Bu həftə · Bu ay (· Qeydiyyat): " + secs);
      const st = () => p.evaluate(() => { const l = document.querySelector("#main .sthead .label"), bk = document.querySelector('#main .sthead [data-n="-1"]'), fw = document.querySelector('#main .sthead [data-n="1"]'), t = document.querySelector('[data-st^="big-"]');
        return { label: l ? l.textContent : "", back: bk && !bk.disabled, fwd: fw && !fw.disabled, on: (document.querySelector('#top [data-act="st-sec"][aria-pressed="true"]') || {}).dataset, tbl: t ? t.dataset.st : "" }; });
      const nav = async (act, n) => { await p.click('#main .sthead [data-act="' + act + '"][data-n="' + n + '"]'); await p.waitForTimeout(350); return st(); };
      await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(350);
      let a = await st();
      check(/27 noyabr|27 ноября/.test(a.label) === false && a.back && !a.fwd && a.tbl === "big-cweek", lang + ": Bu həftə (5–11 Dec): ‹ on, › off: " + JSON.stringify(a));
      a = await nav("st-wnav", -1);
      check(/28/.test(a.label) && /4/.test(a.label) && a.tbl === "big-week" && a.fwd && a.on && a.on.id === "cweek", lang + ": ‹ → the finished week 28 Nov – 4 Dec (19.12: Saturday–Friday), «Bu həftə» lit: " + JSON.stringify(a));
      a = await nav("st-wnav", -1);
      check(/21/.test(a.label) && /27/.test(a.label), lang + ": ‹ again → 21–27 Nov: " + JSON.stringify(a));
      a = await nav("st-wnav", 1); check(/28/.test(a.label), lang + ": › → 28 Nov – 4 Dec: " + a.label);
      a = await nav("st-wnav", 1); check(a.tbl === "big-cweek" && !a.fwd, lang + ": › → Bu həftə again: " + JSON.stringify(a));
      await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.waitForTimeout(350);
      a = await st(); check(a.tbl === "big-cmonth" && a.back && !a.fwd, lang + ": Bu ay: ‹ on, › off: " + JSON.stringify(a));
      a = await nav("st-mnav", -1); check(a.tbl === "big-month" && /(Noyabr|Ноябр)/i.test(a.label + (await p.textContent("#main .sthead"))) && a.on && a.on.id === "cmonth", lang + ": ‹ → November, «Bu ay» lit: " + JSON.stringify(a));
      a = await nav("st-mnav", 1); check(a.tbl === "big-cmonth", lang + ": › → Bu ay again");
      // Qeydiyyat: its period buttons and the same arrows
      if (await p.$('#top [data-act="st-sec"][data-id="reg"]')) {
        await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(350);
        const pers = await p.$$eval('[data-act="st-per"]', (b) => b.map((x) => x.dataset.id));
        check(pers.join() === "today,cweek,cmonth", lang + ": Qeydiyyat periods: " + pers);
        await p.click('[data-act="st-per"][data-id="cweek"]'); await p.waitForTimeout(300);
        a = await nav("st-wnav", -1); check(/28/.test(a.label) && /4 /.test(a.label), lang + ": Qeydiyyat ‹ → the finished week 28 Nov – 4 Dec: " + a.label);
        a = await nav("st-wnav", 1); check(!a.fwd, lang + ": › → this week");
      }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
