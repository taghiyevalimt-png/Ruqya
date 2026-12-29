// 29.12 (v16), what is seen in the windows:
// 1) while a form scrolls, a 2 px strip of it was seen under the pinned «Yaz» / «Əlavə et» (its bar stopped short of the window's edge, also at the sides);
// 2) «Gecə»: the name of a break was a dark slab with the text at its very edge («Qum» — one line, as made on 22.11);
// 3) «Faylı yüklə» (Excel / PDF, iPhone and computer) was underlined, at the left of its button;
// 4) 320 px, Russian: «Удалённые» in the journal stood on the edge of its box.
const { open, check, OWNER, R1, seed } = require("../lib");
module.exports = async () => {
  const bad = [];
  for (const [look, lang, w, h] of [["night", "ru", 320, 568], ["sand", "", 390, 760], ["night", "", 1280, 640]]) {
    const db = seed();
    const s = await open(OWNER, { db, lang, viewport: { width: w, height: h }, init: [(l) => localStorage.setItem("ruqya.look3", l), look] }), tag = look + " " + w + ": ";
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      const shut = async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(500); };
      const bar = async (n) => { await p.locator("#sheet .sticky-save").waitFor(); await p.waitForTimeout(700);
        for (const top of [0, 60, 1e5]) { const v = await p.evaluate((t) => { const e = document.getElementById("sheet"); e.scrollTop = t; const a = e.getBoundingClientRect(), b = e.querySelector(".sticky-save").getBoundingClientRect(), g = e.querySelector(".sticky-save button").getBoundingClientRect();
            return { long: e.scrollHeight - e.clientHeight, under: a.bottom - e.clientTop * 0 - (e.offsetHeight - e.clientHeight - e.clientTop) - b.bottom, left: b.left - a.left - e.clientLeft, right: a.left + e.clientLeft + e.clientWidth - b.right, wide: e.scrollWidth - e.clientWidth, btn: a.bottom - g.bottom }; }, top);
          if (Math.abs(v.under) > 0.6 || Math.abs(v.left) > 0.6 || Math.abs(v.right) > 0.6 || v.wide > 0 || v.btn < 8) bad.push(tag + n + " at " + top + " " + JSON.stringify(v)); } };
      await p.click("#fab"); await bar("booking"); await shut();
      await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300);
      await p.locator('[data-act="new-break"]').first().click(); await bar("break");
      const g = await p.evaluate(() => { const c = getComputedStyle(document.getElementById("b-title")); return { bg: c.backgroundColor, top: c.borderTopWidth, bottom: c.borderBottomWidth }; });
      if (g.bg !== "rgba(0, 0, 0, 0)" || g.top !== "0px" || g.bottom === "0px") bad.push(tag + "break's name " + JSON.stringify(g)); await shut();
      await p.locator('[data-act="new-off"]').first().click(); await bar("days off"); await shut();
      await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(300); await p.click('[data-act="audit"]'); await p.waitForTimeout(700);
      const a = await p.evaluate(() => { const q = document.querySelector("#sheet .auop"), b = q.lastElementChild, r = document.createRange(); r.selectNodeContents(b); return q.getBoundingClientRect().right - r.getBoundingClientRect().right; });
      if (a < 5) bad.push(tag + "journal: the last word is " + a.toFixed(1) + " px from the edge of its box"); await shut();
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click('[data-act="xls"]'); await p.locator("#sheet a.primary").waitFor({ timeout: 20000 });
      const l = await p.evaluate(() => { const e = document.querySelector("#sheet a.primary"), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return { line: getComputedStyle(e).textDecorationLine, off: Math.abs((t.left + t.right) - (b.left + b.right)) / 2 }; });
      if (l.line !== "none" || l.off > 2) bad.push(tag + "Excel button " + JSON.stringify(l));
      if (s.errors.length) bad.push(tag + s.errors.join("; "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("\n"));
};
