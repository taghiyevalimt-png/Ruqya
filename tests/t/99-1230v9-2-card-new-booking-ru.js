// 30.12 (v9): the patient card in Russian on phones 360–412 px wide: «Новая запись» shared a row with the phone, WhatsApp and «Подтвердить» and was cut.
const { open, check, OWNER, seed, bakuToday } = require("../lib");
module.exports = async () => {
  const bad = [];
  for (const lang of ["ru", ""]) { const db = seed(); Object.assign(db.appts[0], { date: bakuToday(1), phone: "050 234 56 78" });
    const s = await open(OWNER, { db, lang, viewport: { width: 360, height: 780 } }), p = s.page;
    try { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1000); await p.click('#tabs [data-tab="patients"]'); await p.locator('#main [data-act="patient"]').first().click(); await p.waitForTimeout(500);
      for (const w of [320, 360, 375, 390, 412, 430]) { await p.setViewportSize({ width: w, height: 780 }); await p.waitForTimeout(250);
        const r = await p.evaluate(() => { const b = document.querySelector("#sheet .btns .primary"); return { t: b.textContent, sw: b.scrollWidth, cw: b.clientWidth, n: b.parentElement.children.length }; });
        check(r.n >= 4, "the card has its four buttons: " + JSON.stringify(r)); if (r.sw > r.cw + 1) bad.push((lang || "az") + " " + w + ": " + JSON.stringify(r)); }
    } finally { await s.close(); } }
  check(!bad.length, bad.join("\n"));
};
