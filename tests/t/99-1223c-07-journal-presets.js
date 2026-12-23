// The journal said only «Yeni qəbulun qiymət və müddətini dəyişdi» when an admin changed «Yeni qəbul: müddət və xidmət»: not
// for whom, not what it was and what it became (and there has been no price there since 23.11). In both languages.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const lang of ["az", "ru"]) {
    const db = L.seed(); db.app_settings = [];
    db.audit_log = [{ id: 5, at: new Date().toISOString(), uid: L.OWNER, tbl: "app_settings", op: "UPDATE", row_id: "presets", old: { value: { price: null, svc: { Masaj: [60, null] }, reader: { [L.R1]: [90, null] }, rsvc: {}, limit: {} } }, new: { value: { price: null, svc: {}, reader: { [L.R1]: [120, null] }, rsvc: { [L.R2]: "Hicama" }, limit: {} } } }];
    const s = await L.open(L.OWNER, { db, lang: lang === "ru" ? "ru" : "" });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="audit"]'); await p.locator("#au-list .log").first().waitFor(); await p.waitForTimeout(300);
      const t = (await p.locator("#au-list .log").first().innerText()).replace(/\s+/g, " ");
      check(!/qiymət|цен/i.test(t.slice(0, 80)), lang + ": the title speaks of a price: " + t);
      const m = lang === "az" ? [/Əli: .*→ .*2 saat/, /Masaj: .*→ —/, /İlkin.*→ Hicama/] : [/Əli: .*→ .*2 ч/, /Массаж: .*→ —/, /İlkin.*→ Хиджама/];
      m.forEach((q) => check(q.test(t), lang + ": " + q + " not in «" + t + "»"));
    } finally { await s.close(); }
  }
};
