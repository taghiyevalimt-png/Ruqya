// 23.12: the second tab is opened while the save is on its way (a tab open before it: 99-1223b-04).
// 22.12 (a booking on its way is kept as a draft of this start of the app, RUN): a second tab of the browser has another RUN. Drawn
// while the first tab's save was on its way it showed «Yadda saxlanmayan qəbul … Geri aç» — and kept it after the booking was saved.
const B = require("../blk"), { L } = B, { check } = L;
module.exports = async () => {
  const s = await B.start(L.OWNER, L.seed()), p = s.page;
  try {
    let go, gate = new Promise((r) => { go = r; });
    await s.context.route("**/rest/v1/appts*", async (r) => { if (r.request().method() === "POST") await gate; return r.fallback(); });
    await p.bringToFront(); await B.form(p);
    await p.fill("#f-name", "Aysel"); await p.fill("#f-phone", "055 222 33 44");
    await p.evaluate((d) => { document.querySelector("#f-reader").value = d.r; document.querySelector("#f-date").value = d.d; document.querySelector("#f-time").value = "15:00"; }, { r: L.R2, d: L.bakuToday(2) });
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500);
    const q = await s.context.newPage(); await q.goto(s.base); await q.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await q.waitForTimeout(700);
    check(!s.db.appts.some((a) => a.name === "Aysel"), "the test: still on its way when the other tab opens");
    go(); await p.waitForTimeout(1500);
    check(s.db.appts.some((a) => a.name === "Aysel"), "the test: the booking is saved");
    check(!(await q.locator(".draftbox").count()), "the other tab still says «Yadda saxlanmayan qəbul» about a saved booking");
  } finally { await s.close(); }
};
