// 02.01.2027 (round 10, helper 2): on a computer «Son tarix» of a repeating break typed only in part (day and month, no year) reads as empty:
// the break was saved for ever, without a word; days off typed so closed one day only. Now the date is asked for. Left empty — for ever, as before.
const { open, check, seed, OWNER } = require("../lib");
module.exports = async () => {
  const db = seed(), bad = [], ok = (c, m) => { if (!c) bad.push(m); }; db.appts = [];
  const s = await open(OWNER, { db, clock: "2027-01-20T06:00:00Z" }), p = s.page; p.setDefaultTimeout(10000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    const err = () => p.evaluate(() => { const e = document.getElementById("b-err"); return e && !e.hidden ? e.textContent : ""; });
    const half = async () => { await p.fill("#b-until", ""); await p.focus("#b-until"); await p.keyboard.type("02"); ok(await p.evaluate(() => { const e = document.getElementById("b-until"); return e.value === "" && e.validity.badInput; }), "typed in part"); };
    await p.click("#fab"); await p.click('#sheet [data-act="kind"][data-id="brk"]'); await p.locator("#b-title").waitFor(); await p.fill("#b-title", "Nahar"); await p.selectOption("#b-rep", "day"); await p.waitForTimeout(600);
    await half(); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700);
    ok(!db.breaks.length && /Tarixi seçin/.test(await err()), "not saved for ever: " + JSON.stringify(db.breaks) + " " + await err());
    if (!db.breaks.length) { await p.fill("#b-until", "2027-02-02"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700); ok(db.breaks.length === 1 && db.breaks[0].date_to === "2027-02-02", "saved with its last day: " + JSON.stringify(db.breaks)); }
    db.breaks.length = 0;
    await p.click("#fab"); await p.click('#sheet [data-act="kind"][data-id="brk"]'); await p.locator("#b-title").waitFor(); await p.fill("#b-title", "Namaz"); await p.selectOption("#b-rep", "day"); await p.waitForTimeout(600); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700);
    ok(db.breaks.length === 1 && db.breaks[0].date_to === null, "left empty: no last day: " + JSON.stringify(db.breaks));
    check(!bad.length, bad.join(" | ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
