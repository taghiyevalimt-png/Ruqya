// The journal called a change of «services a specialist does not do» (app_settings «svc_ban», 29.12) «Yeni qəbulun müddət və xidmətini
// dəyişdi», with nothing under it; a break that was everybody's and became one specialist's said «— → Əli»; Russian «Статистику … изменено».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const lang of ["az", "ru"]) {
    const db = L.seed(), at = new Date().toISOString(); db.app_settings = [];
    db.audit_log = [
      { id: 5, at, uid: null, tbl: "app_settings", op: "INSERT", row_id: "svc_ban", old: null, new: { value: { b: { [L.R1]: ["Ruqya"] } } } },
      { id: 6, at, uid: null, tbl: "app_settings", op: "UPDATE", row_id: "svc_ban", old: { value: { b: { [L.R1]: ["Ruqya"] } } }, new: { value: { b: { [L.R1]: ["Ruqya", "Masaj"], [L.R2]: [] } } } },
      { id: 7, at, uid: L.OWNER, tbl: "breaks", op: "UPDATE", row_id: L.uuid(), old: { title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: null }, new: { title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: L.R1 } },
      { id: 8, at, uid: L.OWNER, tbl: "stat_edits", op: "UPDATE", row_id: L.uuid(), old: { agent_id: L.AGENT, col: "a", per: "week", period_start: "2026-12-19", value: 5 }, new: { agent_id: L.AGENT, col: "a", per: "week", period_start: "2026-12-19", value: 6 } }];
    const s = await L.open(L.OWNER, { db, lang: lang === "ru" ? "ru" : "" });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="audit"]'); await p.locator("#au-list .log").first().waitFor(); await p.waitForTimeout(300);
      const t = (await p.locator("#au-list .log").allInnerTexts()).map((x) => x.replace(/\s+/g, " ")), ru = lang === "ru";   // newest first
      check((ru ? /^Статистику продаж изменил\(а\)/ : /^Satış statistikasını dəyişdi/).test(t[0]), lang + ": " + t[0]);
      check((ru ? /Специалист: Все → Əli/ : /Mütəxəssis: Hamısı → Əli/).test(t[1]), lang + ": " + t[1]);
      check((ru ? /какие услуги не записывают.*Əli: \S+ → \S+, Массаж/ : /hansı xidmətlərin yazılmadığını.*Əli: Ruqya → Ruqya, Masaj/).test(t[2]) && !/İlkin/.test(t[2]), lang + ": " + t[2]);
      check((ru ? /какие услуги не записывают.*Əli: — → / : /hansı xidmətlərin yazılmadığını.*Əli: — → Ruqya/).test(t[3]), lang + ": " + t[3]);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
