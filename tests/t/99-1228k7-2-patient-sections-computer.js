// 28.12, a computer: the row of the patients' sections was as wide as the text column and its scroll bar is hidden — with a mouse
// «Qayıtmayanlar» and «Nömrəsiz» were not seen and could not be opened. On a wide window the row wraps; on a phone it is one row as before.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const [w, lang] of [[1280, "ru"], [1000, "az"], [768, "ru"], [390, "ru"]]) {
    const db = L.seed(); db.blocked_phones = []; db.appts[0].phone = "N";
    const s = await L.open(L.OWNER, { db, lang, viewport: { width: w, height: 900 } });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(900);
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const e = document.querySelector("#main .psrow"), q = e.getBoundingClientRect(), b = [...e.children].map((x) => [x.textContent, x.getBoundingClientRect()]); return { rows: new Set(b.map((x) => Math.round(x[1].top))).size, out: b.filter((x) => x[1].right > q.right + 1 || x[1].bottom > q.bottom + 1).map((x) => x[0]), nophone: !!e.querySelector('[data-id="nophone"]'), pageX: document.documentElement.scrollWidth - innerWidth }; });
      check(r.nophone, w + ": «Nömrəsiz» is there"); check(r.pageX <= 0, w + ": the page is not wider");
      if (w >= 700) check(!r.out.length, w + " " + lang + ": sections out of sight: " + r.out.join(", ")); else check(r.rows === 1, w + ": one row on a phone");
      check(!s.errors.length, s.errors.join("; "));
    } finally { await s.close(); }
  }
};
