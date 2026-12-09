// 09.12 17:46 (owner: «ещё раз ищи ошибки… стабильность, плавность, скорость»), third deep check after Gecə / Qum:
// - the kept day pictures and the measured sizes were keyed by «night or not»: Gecə and Tünd (both dark), Qum and Açıq
//   (both light) shared a key, so after a switch the day could come back drawn in the other look. Now keyed by the look;
// - Gecə: a plain button on a card (Qrafik / Rəng / Dəyiş) had its edge in the card's own colour and read as bare text;
// - the day list: cards out of sight are not laid out until they come near (Siyahı opened ~2× faster on a weak phone);
// - the reminder text works out «bəy / xanım» once per name (it ran over 48 names for every row of the list).
const L = require("../lib");
const { check } = L;
const lum = (c) => { const p = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const src = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "index.html"), "utf8");
    const ctx = (src.match(/function dayCtx\(\)\{[^\n]*/) || [""])[0], fk = (src.match(/function fitKey\([^\n]*/) || [""])[0];
    check(/lookOf\(\)/.test(ctx) && !/isNight/.test(ctx) && /lookOf\(\)/.test(fk) && !/isNight/.test(fk), "the kept day pictures and sizes are keyed by the look, not by dark / light: " + ctx.slice(0, 160) + " / " + fk.slice(0, 120));
    check(/var rTitleM=\{\}/.test(src) && /function rTitle\(n\)\{var k=String\(n\|\|""\);if\(rTitleM\.hasOwnProperty\(k\)\)/.test(src), "bəy / xanım worked out once per name (the wording itself: 99-1128-remind-text)");
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(800);
    const cv = await p.evaluate(() => [...document.querySelectorAll("#main>.card.compact")].map((c) => getComputedStyle(c).contentVisibility));
    check(cv.length > 0 && cv.every((x) => x === "auto"), "Siyahı: cards out of sight are skipped until near: " + JSON.stringify(cv));
    await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(600);
    const b = await p.evaluate(() => { const e = document.querySelector('.reader [data-act="color"]'), c = getComputedStyle(e); return { edge: c.borderTopColor, w: c.borderTopWidth, card: getComputedStyle(e.closest(".reader")).backgroundColor }; });
    check(b.w !== "0px" && cr(b.edge, b.card) >= 1.3, "Gecə: a plain button on a card shows its edge: " + JSON.stringify(b));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
