// 28.12: the refusal «Bu, əsl nömrəyə oxşamır» was not seen. A tap on the calendar opens the short form; «Yaz» opened its other fields
// and they pushed the red words out of the window. In the long form the words stood at the end while the number's field was focused:
// with the keyboard open one of the two was out of sight. Now they stand under the number; the other refusals — above the button.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), bad = [];
  for (const [w, h, lang] of [[320, 568, "ru"], [390, 760, "az"], [768, 1000, "ru"]]) {
    const db = L.seed(); db.appts.length = 0;
    const s = await L.open(L.OWNER, { db, lang, viewport: { width: w, height: h }, clock: t + "T06:00:00Z" });
    try {
      const p = s.page, tag = w + " " + lang + ": "; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      const save = async () => { await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700); };
      // in sight: inside the window and above the button (or the keyboard)
      const seen = (id) => p.evaluate((id) => { const e = document.getElementById(id), sh = document.getElementById("sheet").getBoundingClientRect(), b = document.querySelector("#sheet .sticky-save").getBoundingClientRect(); if (!e || e.hidden) return "hidden"; const r = e.getBoundingClientRect(), lo = Math.min(b.top, innerHeight); return r.top >= sh.top - 1 && r.bottom <= lo + 1 ? "" : [r.top, r.bottom].map(Math.round) + " of " + Math.round(sh.top) + "–" + Math.round(lo); }, id);
      const want = async (what, ids) => { for (const id of ids) { const v = await seen(id); if (v) bad.push(tag + what + ", " + id + ": " + v); } };
      // the short form
      await p.evaluate(() => { document.querySelector("#cal .col").click(); }); await p.locator("#f-sum").waitFor(); await p.waitForTimeout(500);
      await save(); await want("short, no name", ["f-err"]);
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(600); await p.evaluate(() => { document.querySelector("#cal .col").click(); }); await p.locator("#f-sum").waitFor(); await p.waitForTimeout(500);
      await p.fill("#f-name", "Test"); await p.fill("#f-phone", "N"); await save(); await want("short, «N»", ["f-err", "f-phone"]);
      check(await p.evaluate(() => !document.getElementById("f-more").hidden), tag + "the other fields are open");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(600); await p.evaluate(() => { const b = document.querySelector('[data-act="draft-drop"]'); if (b) b.click(); }); await p.waitForTimeout(400);
      // the long form; then the keyboard opens (Android makes the page shorter)
      await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.waitForTimeout(500);
      await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Test"); await p.fill("#f-phone", "678"); await p.fill("#f-time", "20:00"); await save(); await want("long", ["f-err", "f-phone"]);
      if (w < 700) { await p.setViewportSize({ width: w, height: Math.round(h * 0.6) }); await p.waitForTimeout(600); await want("keyboard", ["f-err", "f-phone"]); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600); }
      // another refusal after it stands at the end again, above the button; a real number is saved
      await p.fill("#f-phone", "050 234 56 78"); await p.fill("#f-name", ""); await save(); await want("no name", ["f-err"]);
      check(await p.evaluate(() => document.getElementById("f-err").nextElementSibling.classList.contains("sticky-save")), tag + "the other refusals stay above the button");
      await p.fill("#f-name", "Test"); await save(); check(s.db.appts.length === 1, tag + "saved with a real number");
      check(!s.errors.length, tag + s.errors.join("; "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("\n      "));
};
