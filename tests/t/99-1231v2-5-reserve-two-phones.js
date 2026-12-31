// 31.12: two phones with one reserve open; one makes it a booking («Qəbula çevir»), the other, which has not heard of it yet, taps «Rezervi ləğv
// et»: it said «Rezerv ləğv olundu — vaxt boşaldı» and showed the time free, while the booking stood on the server.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const d = L.bakuToday(3), db = L.seed(), hu = new Date(Date.now() + 864e5).toISOString();
  Object.assign(db.appts[0], { name: "Rezerv", date: d, time: "12:00", duration: 60, phone: "050 234 56 71", status: "hold", hold_until: hu, created_by: L.AGENT });
  const id = db.appts[0].id, row = () => db.appts.find((x) => x.id === id), a = await L.open(L.AGENT, { db }), b = await L.open(L.OWNER, { db });
  try {
    for (const s of [a, b]) { const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await p.evaluate((x) => window.ruqyaOpen(x, false), d); await p.waitForTimeout(700);
      await p.locator('#cal [data-id="' + id + '"]').first().click(); await p.waitForTimeout(600); }
    await b.page.click('#sheet [data-act="hold-ok"]'); await b.page.waitForTimeout(600); check(row().status === "wait", "a booking now");
    await a.page.click('#sheet [data-act="hold-drop"]'); await a.page.waitForTimeout(1500);
    check(row().status === "wait" && row().hold_until === hu, "the booking is left as it is: " + row().hold_until);
    check(await a.page.locator("#undo.on").count() === 0, "not said to be given back: " + await a.page.locator("#undo").textContent().catch(() => ""));
    check(/Dəyişiklik saxlanmadı/.test(await a.page.evaluate(() => document.body.innerText)), "said that nothing was changed");
    if (!await a.page.locator("#overlay").isHidden()) { await a.page.click('#sheet [data-act="close"]'); await a.page.waitForTimeout(700); }
    check(await a.page.locator('#cal .ev[data-id="' + id + '"]').count() === 1, "the booking is on the screen");
    check(!a.errors.length && !b.errors.length, "page errors: " + a.errors.concat(b.errors).join(" ; "));
  } finally { await a.close(); await b.close(); }
};
