// 28.12, iPhone: the keyboard does not make the page shorter, it only covers its lower part (window.visualViewport). «Yaz» with a number that
// is not real puts the cursor into the number, the keyboard opens — and it covered the red words (small iPhones; the ⛔ line too).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), bad = [];
  for (const [w, h, kb, lang] of [[320, 568, 260, "ru"], [375, 667, 304, "az"], [390, 844, 380, "ru"]]) {
    const db = L.seed(); db.appts.length = 0;
    const s = await L.open(L.OWNER, { db, lang, viewport: { width: w, height: h }, touch: true, clock: t + "T06:00:00Z", init: [() => {
      const v = new EventTarget(); v.k = 0; v.offsetTop = v.offsetLeft = 0; v.scale = 1; Object.defineProperty(v, "height", { get: () => innerHeight - v.k }); Object.defineProperty(v, "width", { get: () => innerWidth });
      Object.defineProperty(window, "visualViewport", { get: () => v }); window.kbd = (k) => { v.k = k; v.dispatchEvent(new Event("resize")); }; }] });
    try {
      const p = s.page, tag = w + "×" + h + " " + lang + ": "; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      const seen = async (what, ids) => { const v = await p.evaluate(([ids, kb]) => ids.map((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(), top = document.getElementById("sheet").getBoundingClientRect().top; return !e.hidden && r.height && r.top >= top - 1 && r.bottom <= innerHeight - kb + 1 ? "" : id + " " + Math.round(r.top) + "–" + Math.round(r.bottom) + " of " + Math.round(top) + "–" + (innerHeight - kb); }).filter(Boolean).join(", "), [ids, kb]); if (v) bad.push(tag + what + ": " + v); };
      const save = async () => { await p.evaluate(() => document.activeElement.blur()); await p.evaluate(() => window.kbd(0)); await p.waitForTimeout(500); await p.click('#sheet [data-act="save-appt"]'); check(await p.evaluate(() => document.activeElement.id) === "f-phone", tag + "the cursor is in the number"); await p.waitForTimeout(400); await p.evaluate((k) => window.kbd(k), kb); await p.waitForTimeout(500); };
      await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.waitForTimeout(500);
      await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Test"); await p.fill("#f-phone", "678"); await p.fill("#f-time", "20:00"); await save(); await seen("long form", ["f-phone", "f-err"]);
      await p.click('#sheet [data-act="close"]', { force: true }).catch(() => {}); await p.evaluate(() => window.kbd(0)); await p.keyboard.press("Escape"); await p.waitForTimeout(700); await p.evaluate(() => { const b = document.querySelector('[data-act="draft-drop"]'); if (b) b.click(); }); await p.waitForTimeout(400);
      await p.evaluate(() => { document.querySelector("#cal .col").click(); }); await p.locator("#f-sum").waitFor(); await p.waitForTimeout(500);
      await p.fill("#f-name", "Test"); await p.fill("#f-phone", "N"); await save(); await seen("short form", ["f-phone", "f-err"]);
      await p.fill("#f-phone", "050 234 56 78"); await p.evaluate(() => { document.activeElement.blur(); window.kbd(0); }); await p.waitForTimeout(500); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(600);
      check(s.db.appts.length === 1, tag + "saved with a real number"); check(!s.errors.length, tag + s.errors.join("; "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("\n      "));
};
