// 28.12 (second check): a real number is not refused, dialled or blocked wrongly because of what stands beside it. Made-up numbers.
//  1) «050 234 56 78 2 uşaq», «… 35 yaş» were refused («2 uşaq 050 …» was taken); the server takes them too;
//  2) «055 234 56 78 Əli 2» put on the black list kept the digits «5234 56 78 2» — a stranger's; the patient could still be booked;
//  3) «+961 3 234 568» (Lebanon) opened WhatsApp of a Russian number (wa.me/7961…).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(3), db = L.seed(), base = Object.assign({}, db.appts[0], { status: "wait", date: t, duration: 30, created_by: L.OWNER }); db.appts.length = 0;
  db.appts.push(Object.assign({}, base, { id: L.uuid(), time: "09:00", reader_id: L.R1, name: "Livan", phone: "+961 3 234 568" }), Object.assign({}, base, { id: L.uuid(), time: "10:00", reader_id: L.R1, name: "Sonda Rəqəm", phone: "055 234 56 78 Əli 2" }));
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    const yes = ["050 234 56 71 2 uşaq", "+994 50 234 56 72 35 yaş", "050 234 56 73 - 2 nəfər"], no = ["050 234 56 7 uşaq", "050 234 56 789 uşaq", "050 234 5 12 yaş", "050 234 56 78 2"];
    let h = 9; await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.selectOption("#f-reader", L.R2); await p.fill("#f-date", t); await p.fill("#f-time", "09:00"); await p.fill("#f-name", "Yox");
    for (const x of no) { await p.fill("#f-phone", x); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(300); check(/əsl nömrəyə oxşamır/.test(await err()), "must be refused: " + x + " — " + await err()); }
    for (const x of yes) {
      if (h > 9) { await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.selectOption("#f-reader", L.R2); await p.fill("#f-date", t); }
      const n = "Sözlü " + h; await p.fill("#f-time", String(h + 1) + ":00"); await p.fill("#f-name", n); await p.fill("#f-phone", x); h += 2; await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
      check(s.db.appts.some((a) => a.name === n && a.phone === x), "a real number is refused: " + x + " — " + await err()); check(L.phoneRealSql(x), "the server refuses " + x);
      await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c && !document.getElementById("overlay").hidden) c.click(); }); await p.waitForTimeout(400); }
    await L.goDay(p, t); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(700);
    const wa = await p.$$eval('#main a[href*="wa.me"]', (l) => l.map((a) => a.getAttribute("href").split("?")[0]).join(" "));
    check(/wa\.me\/9613234568(?!\d)/.test(wa) && !/79613234568/.test(wa), "Lebanon's WhatsApp: " + wa);
    for (const d of ["994502345671", "994502345672", "994502345673"]) check(wa.includes(d), "WhatsApp of the patient's own number: " + d + " in " + wa);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400); await p.locator('[data-act="patient"]', { hasText: "Sonda" }).first().click(); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(400); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(600);
    const b = (s.db.blocked_phones || []).map((x) => String(x.phone).replace(/\D/g, "").slice(-9)).join();
    check(b === "552345678", "the patient's own number is blocked: " + b);
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
