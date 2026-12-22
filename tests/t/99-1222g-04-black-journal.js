// 22.12: the journal says «Qara siyahıya saldı» / «Qara siyahıdan çıxardı» with the name, number and reason — no raw columns, no
// «Bərpa et»; the filter «Qara siyahı»; both languages.
const { L, bl, start } = require("../blk"), { check } = L;
module.exports = async () => {
  for (const ru of [0, 1]) {
    const db = L.seed(), at = new Date().toISOString(), b = bl({ note: "kobud" });
    db.audit_log = [{ id: 2, at, uid: L.OWNER, tbl: "blocked_phones", op: "DELETE", row_id: b.id, old: b, new: null }, { id: 1, at, uid: L.OWNER, tbl: "blocked_phones", op: "INSERT", row_id: b.id, old: null, new: b }];
    const s = await start(L.OWNER, db, ru ? { lang: "ru" } : {});
    try {
      const p = s.page; await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250); await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor();
      const l = await p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
      check((ru ? /Убрал\(а\) из чёрного списка/ : /Qara siyahıdan çıxardı/).test(l[0]) && (ru ? /Внёс\(ла\) в чёрный список/ : /Qara siyahıya saldı/).test(l[1]), l.join(" | "));
      check(/Pis Pasiyent · 050 111 22 33/.test(l[1]) && (ru ? /Причина: «kobud»/ : /Səbəb: «kobud»/).test(l[1]) && !/blocked|created|501112233/.test(l.join()), "name, number, reason only: " + l[1]);
      check(!(await p.locator('#sheet [data-act="restore"]').count()), "nothing to restore");
      s.ctl.log.length = 0; await p.selectOption("#au-g", "black"); await p.waitForTimeout(700); check(s.ctl.log.some((x) => /audit_log/.test(x) && /blocked_phones/.test(decodeURIComponent(x))) && (await p.locator("#sheet .log").count()) === 2, "the filter");
    } finally { await s.close(); }
  }
};
