// 29.12 the search stays when another section is opened: «Təsdiq» (badge 1), «Ləğv olunanlar» and «Qayıtmayanlar» with a name
// that is not there said that the section itself is empty («Bugün və sabah üçün təsdiq gözləyən qəbul yoxdur»).
const { L, ap, start, sec, txt } = require("../blk"), { check } = L;
module.exports = async () => {
  const db = L.seed();
  db.appts = [ap({ date: L.bakuToday(1), name: "Aysel" }), ap({ date: L.bakuToday(0), status: "cancel", name: "Aysel", phone: "055 234 56 78" }),
    ap({ date: L.bakuToday(-100), name: "Aysel", phone: "070 234 56 78", created_at: new Date(Date.now() - 101 * 864e5).toISOString() })];
  const s = await start(L.OWNER, db);
  try {
    const p = s.page; await sec(p, "conf"); await p.waitForTimeout(900);
    const see = async (id, q) => { await p.fill("#q", q); await sec(p, id); await p.waitForTimeout(700); return { t: await txt(p, "#plist"), n: await p.locator("#plist .who").count() }; };
    for (const id of ["conf", "cancel", "lost"]) {
      const a = await see(id, "Zəhra"); check(a.n === 0 && /Heç kim tapılmadı/.test(a.t), id + ": nobody found, not «the section is empty»: " + a.t.slice(-90));
      const b = await see(id, "aysəl"); check(b.n === 1, id + ": and Aysel is found: " + b.n);
    }
    await sec(p, "cancel"); await p.fill("#q", "Zəhra"); await p.click('[data-act="pc-week"][data-n="1"]'); await p.waitForTimeout(400);
    check(/Heç kim tapılmadı/.test(await txt(p, "#plist")), "a chosen week with cancelled bookings: the same");
    await p.click('[data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(400);
    check(/Seçilən həftədə ləğv olunan qəbul yoxdur/.test(await txt(p, "#plist")), "a week with none: as before");
    db.appts.length = 0; await p.fill("#q", ""); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1300);
    await sec(p, "conf"); check(/təsdiq gözləyən qəbul yoxdur/.test(await txt(p, "#plist")), "really empty: as before");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
