// 30.12: «only this day / all days» was asked for a repeating break; meanwhile a colleague wrote a booking under it. The answer showed the warning and
// «Yenə də yadda saxla», and that button did nothing.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), A = db.readers.filter((r) => !r.archived)[0], id = L.uuid(), d = L.bakuToday(3); db.app_settings = []; db.appts = db.appts.filter((a) => a.date !== d);
  db.breaks = [{ id, title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: A.id, days: null, date_from: L.bakuToday(-5), date_to: null, skip: null, mday: null, created_at: "2026-11-01T00:00:00Z" }];
  const s = await L.open(L.OWNER, { db, rt: true }), p = s.page; p.setDefaultTimeout(15000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    await L.goDay(p, d); await p.waitForTimeout(500); await p.locator("#cal .brk", { hasText: "Namaz" }).first().click(); await p.click('#sheet [data-act="brk-edit"]'); await p.locator("#b-title").waitFor();
    await p.fill("#b-title", "Günorta namazı"); for (let i = 0; i < 2 && !await p.locator('#sheet [data-act="brk-scope"]').count(); i++) { await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(500); }
    const src = db.appts.find((a) => a.reader_id) || {}, n = Object.assign({}, src, { id: L.uuid(), date: d, time: "13:00", reader_id: A.id, status: "wait", name: "Yeni", phone: "050 234 56 78", updated_at: new Date().toISOString() });
    db.appts.push(n); s.ctl.rt("INSERT", "appts", n); await p.waitForTimeout(700);
    const b = p.locator('#sheet [data-act="brk-scope"][data-id="all"]'); await b.click(); await p.waitForTimeout(500);
    if (await b.count()) { check(/qəbul yazılıb/.test(await p.textContent("#b-err")), "warned: " + await p.textContent("#b-err")); await b.click(); await p.waitForTimeout(900); } else check(false, "no warning — the test did not reach the case");
    check(db.breaks[0].title === "Günorta namazı", "the second tap saves: " + db.breaks[0].title); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
