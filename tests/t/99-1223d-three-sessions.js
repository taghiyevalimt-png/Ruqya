// Owner 23.12: one patient with 3 separate sessions is 3 sessions and 3 «Uğurlu» for the agents who wrote them. The numbers were
// right; the note under «Yeni pasiyent / Qayıdan» («each patient is counted once») read as a rule for the agents too — it says now
// that it is only about those three numbers.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const lang of ["az", "ru"]) {
    const db = L.seed(), base = Object.assign({}, db.appts[0]); db.appts.length = 0;
    const add = (o) => db.appts.push(Object.assign({}, base, { id: L.uuid(), name: "Üç Seans", phone: "0501112233", status: "wait", follow: 0, service: "Ruqya", duration: 60, created_by: L.AGENT, created_at: "2026-12-20T08:00:00Z", updated_at: "2026-12-20T08:00:00Z" }, o));
    add({ date: "2026-12-20", time: "14:00" }); add({ date: "2026-12-21", time: "14:00" }); add({ date: "2026-12-22", time: "10:00" });
    add({ date: "2026-12-22", time: "15:00", status: "cancel" }); add({ date: "2026-12-25", time: "15:00" });   // cancelled; still ahead
    const s = await L.open(L.OWNER, { db, lang, clock: "2026-12-23T10:00:00Z" });
    try {
      const p = s.page; p.setDefaultTimeout(8000);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.clock.runFor(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.clock.runFor(600);
      await p.locator(".chip,button").filter({ hasText: lang === "az" ? /^Bu həftə$/ : /^Эта неделя$/ }).first().click(); await p.clock.runFor(900);
      // «Ümumi cədvəl»: the agent's row — Müraciət WP, SŞ, ümumi, then Yazdı, Uğurlu, Ləğv
      const g = await p.evaluate(() => { const t = document.querySelector("tr.ok2").closest("table"); return [].map.call(t.tBodies[0].rows, (r) => [].map.call(r.cells, (c) => c.textContent.trim())); });
      const row = g.find((r) => /Nurlana/.test(r[0]));
      check(row && row.slice(4, 7).join() === "5,3,1", "the agent: 5 written, 3 successful, 1 cancelled — " + JSON.stringify(g));
      const note = await p.locator(".stnewret").innerText();
      check(lang === "az" ? /bir pasiyentin 3 seansı = 3 «Uğurlu»/.test(note) : /3 сеанса одного пациента = 3 «Успешно»/.test(note), "the note says the agents' numbers count sessions: " + note);
      await p.locator(".stnewret").scrollIntoViewIfNeeded();
      check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
