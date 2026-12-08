// 08.12 (bug hunt after Kassa was removed): a phone that had «Məhsul» as the last statistics section (kept on the
// phone as ruqya.stsec = "prod") opens Statistika normally on the first section, with tables and no errors; the
// texts no longer mention Kassa, the «Məhsul» Excel sheet or sales in the evening report.
const { open, check, OWNER, SPEC, seed } = require("../lib");
module.exports = async () => {
  // texts about the removed Kassa: the Excel hint, the specialist hint and the evening report hint
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "index.html"), "utf8");
  for (const t of ["Keçən ay, Məhsul, Qeydiyyat", "statistika və Kassa ona", "ləğvlər, satış.", "отмены, продажи.", "Товары, Регистрации"]) check(!html.includes(t), "no old text: " + t);
  for (const who of [OWNER, SPEC]) {
    const s = await open(who, { db: seed() });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
      await p.evaluate(() => localStorage.setItem("ruqya.stsec", "prod")); await p.reload();
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
      const r = await p.evaluate(() => ({ on: (document.querySelector('#top [data-act="st-sec"][aria-pressed="true"]') || {}).dataset, tables: document.querySelectorAll("#main table").length, txt: document.getElementById("main").textContent }));
      check(r.on && r.on.id !== "prod" && r.tables > 0, who + ": a section is chosen and shown: " + JSON.stringify([r.on, r.tables]));
      if (who === OWNER) {
        await p.click('[data-act="xls"]').catch(() => {}); await p.waitForTimeout(500);
        const t = await p.evaluate(() => (document.getElementById("sheet") || {}).textContent || ""); check(/Qeydiyyat|Bu həftə/.test(t), "the Excel window is open: " + t.slice(0, 120));
        check(!/Keçən ay, Məhsul/.test(t), "the Excel window does not promise a «Məhsul» sheet");
      }
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
