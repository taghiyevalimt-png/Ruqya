// Looks (02.01.2027): the name of a 30-minute break was cut through the letters of its second line; the hint «Название перерыва,
// например: Намаз» did not fit any phone and broke off with no «…»; on a tablet and a computer the windows had square lower corners.
const { open, check, OWNER, seed, R1 } = require("../lib");
module.exports = async () => {
  const bad = [], check0 = (c, m) => { if (!c) bad.push(m); };
  for (const [w, lang] of [[390, "ru"], [320, "ru"], [320, ""]]) {
    const db = seed(), b = { days: null, date_from: null, date_to: null, skip: null, mday: null, created_at: "2026-11-01T08:00:00Z" };
    db.breaks = [{ ...b, id: "b0000000-0000-4000-8000-000000000001", title: "Namaz və nahar fasiləsi, sonra qısa istirahət", start_time: "13:30", end_time: "14:00", reader_id: null }, { ...b, id: "b0000000-0000-4000-8000-000000000002", title: "Uzaq rayona gediş və qohumların ziyarəti", start_time: "16:00", end_time: "17:30", reader_id: R1 }];
    const s = await open(OWNER, { db, lang, clock: "2027-01-20T09:10:00Z", viewport: { width: w, height: 760 } });
    try {
      const p = s.page; await p.locator("#cal .brk").first().waitFor(); await p.waitForTimeout(600);
      const cut = await p.$$eval("#cal .brk", (es) => es.map((e) => { const q = e.getBoundingClientRect(), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = document.createRange(), i = e.querySelector("span"), lim = Math.min(q.bottom, i ? i.getBoundingClientRect().bottom : 1e9); r.selectNodeContents(w.nextNode());
        return [...r.getClientRects()].filter((x) => x.top < lim - 1 && x.bottom > lim + 1).length + ":" + Math.round(q.height); }));
      check0(cut.length >= 2 && cut.every((x) => x[0] === "0"), w + " " + lang + ": a line of a break's name is cut through: " + cut);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.locator('[data-act="new-break"]').first().click(); await p.locator("#b-title").waitFor(); await p.waitForTimeout(400);
      const h = await p.$eval("#b-title", (e) => { const ps = getComputedStyle(e, "::placeholder"), cs = getComputedStyle(e), g = document.createElement("canvas").getContext("2d"); g.font = ps.fontWeight + " " + ps.fontSize + " " + cs.fontFamily; return [Math.round(g.measureText(e.placeholder).width), e.offsetWidth - 4, cs.textOverflow]; });
      check0(h[0] <= h[1], w + " " + (lang || "az") + ": the hint of the break's name does not fit: " + h); check0(h[2] === "ellipsis", "a long text in a field ends with …");
      if (w === 390) { await p.setViewportSize({ width: 820, height: 1000 }); await p.waitForTimeout(300); const c = await p.$eval("#sheet", (e) => { const q = getComputedStyle(e), b = e.getBoundingClientRect(); return [q.borderBottomLeftRadius, Math.round(innerHeight - b.bottom)]; }); check0(c[1] < 20 || parseFloat(c[0]) > 10, "a window in the middle of a tablet has square lower corners: " + c); }
      check0(!s.errors.length, s.errors.join());
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
