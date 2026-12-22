// 22.12 «Qara siyahı»: an agent cannot turn an old visit of a blocked patient into a new one by moving it to a coming day; the
// message is said in the form and what was typed stays.
const { L, ap, bl, start, txt } = require("../blk"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = []; const a = ap({ date: L.bakuToday(-2) }); db.appts.push(a); db.blocked_phones = [bl({})];
  const s = await start(L.AGENT, db);
  try {
    const p = s.page; await L.goDay(p, a.date); await p.waitForTimeout(400); await p.click('#cal .ev[data-id="' + a.id + '"]'); await p.locator("#sheet .detail").waitFor();
    if (await p.locator('#sheet [data-act="edit-appt"]').count()) {
      await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-date").waitFor(); await p.waitForTimeout(400);
      await p.fill("#f-date", L.bakuToday(4)); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(600);
      check(/qara siyahıya salınıb/.test(await txt(p, "#f-err")), "said in the form: " + (await txt(p, "#f-err")));
      check((await p.inputValue("#f-date")) === L.bakuToday(4), "what was typed stays");
    }
    check(db.appts[0].date === L.bakuToday(-2), "not moved on the server");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
