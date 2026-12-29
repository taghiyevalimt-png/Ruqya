// 29.12 «Ləğv olunanlar» keeps two years: «5 yanvar» in the list was one of three days — a day about a year old or older has its
// year (also «Son gəliş» in «Qayıtmayanlar»). And the cancelled bookings written by specialists (the lower block) were all
// drawn at once, whatever their number, while the list above comes by 60: now by pieces too, and all are reachable.
const { L, ap, start, sec, txt } = require("../blk"), { check } = L;
module.exports = async () => {
  const db = L.seed(), sp = db.staff.filter((x) => x.role === "specialist")[0]; check(!!sp, "a specialist in the copy");
  db.appts = [ap({ date: L.bakuToday(-400), status: "cancel", name: "Köhnə Ləğv" }), ap({ date: L.bakuToday(-30), status: "cancel", name: "Təzə Ləğv", phone: "055 234 56 78" }),
    ap({ date: L.bakuToday(-400), name: "Köhnə Gəliş", phone: "070 234 56 78", created_at: new Date(Date.now() - 401 * 864e5).toISOString() })];
  for (let i = 0; i < 200; i++) db.appts.push(ap({ date: L.bakuToday(-100 - i), status: "cancel", name: "Özü " + i, phone: "", created_by: sp.id }));
  const s = await start(L.OWNER, db);
  try {
    const p = s.page, y = L.bakuToday(-400).slice(0, 4); await sec(p, "cancel"); await p.waitForTimeout(1200);
    const d = (n) => p.evaluate((x) => { const c = [...document.querySelectorAll("#plist .card.cancel")].find((e) => e.textContent.includes(x)); return c ? c.querySelector(".time small").textContent : ""; }, n);
    check((await d("Köhnə Ləğv")).includes(y), "an old one has its year: " + await d("Köhnə Ləğv")); check(!/\d{4}/.test(await d("Təzə Ləğv")), "a recent one is as before: " + await d("Təzə Ləğv"));
    const n = () => p.locator("#plist .card.cancel").count(), n0 = await n(); check(n0 <= 62, "the lower block is drawn by pieces: " + n0);
    check(/— 200/.test(await txt(p, "#plist .cxaside")), "its number is the whole one");
    for (let i = 0; i < 4 && await p.locator('#plist [data-act="cx-more"]').count(); i++) { await p.evaluate(() => document.querySelector('#plist [data-act="cx-more"]').click()); await p.waitForTimeout(300); }
    check(await n() === 202, "«Daha çox göstər» shows all: " + await n());
    await p.evaluate(() => { document.getElementById("main").scrollTop = 0; });
    const wide = await p.evaluate(() => [...document.querySelectorAll("#plist .card.cancel .time")].some((e) => e.scrollWidth > e.clientWidth + 1)); check(!wide, "the date fits its column");
    await sec(p, "lost"); check((await txt(p, "#plist")).includes(y), "«Son gəliş» with its year");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
