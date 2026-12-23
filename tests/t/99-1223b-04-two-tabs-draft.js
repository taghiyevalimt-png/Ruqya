// 23.12: the app open in two tabs (a computer at the reception). A booking saved on a slow line in one tab stood in the other as
// «Yadda saxlanmayan qəbul … Geri aç» (its draft «on its way», kept in the common storage since 22.12) — and stayed there after
// it had been saved, until something was tapped. Now the other tab does not show it, and a booking that really failed appears
// in both at once.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed() });
  try {
    const p = s.page; p.setDefaultTimeout(8000);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const q = await s.context.newPage(); q.on("pageerror", (e) => s.errors.push(String(e)));
    await q.goto(s.base); await q.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await q.waitForTimeout(1200);
    const box = () => q.evaluate(() => { const e = document.querySelector(".draftbox"); return e ? e.textContent : ""; });
    const redraw = async () => { await q.bringToFront(); await q.click('#tabs [data-tab="stats"]'); await q.waitForTimeout(400); await q.click('#tabs [data-tab="day"]'); await q.waitForTimeout(400); };
    const book = async (name, phone, time) => { await p.bringToFront(); await p.click("#fab"); await p.locator("#f-date").waitFor(); await p.waitForTimeout(600);
      await p.selectOption("#f-reader", L.R2); await p.fill("#f-name", name); await p.fill("#f-phone", phone); await p.fill("#f-date", L.bakuToday(1)); await p.fill("#f-time", time); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(300); };
    s.ctl.chaos = { rnd: () => 0.5, delay: 5000 };   // the answer comes 2.5 s later
    await book("Yavaş", "0501112277", "14:00"); s.ctl.chaos = null;
    await redraw();
    check(!s.db.appts.some((a) => a.name === "Yavaş"), "still on its way");
    check(!/Yavaş/.test(await box()), "the other tab calls a booking on its way unsaved: " + await box());
    await q.waitForTimeout(3000);
    check(s.db.appts.some((a) => a.name === "Yavaş"), "saved");
    check(!(await box()), "the other tab still shows after the save: " + await box());
    s.ctl.failWrite = { status: 500, body: { code: "XX000", message: "x" } };
    await book("Alınmadı", "0501112288", "16:00"); await q.waitForTimeout(1200);
    check(/Alınmadı/.test(await box()), "a booking that failed is offered in the other tab too, without a tap: «" + await box() + "»");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
