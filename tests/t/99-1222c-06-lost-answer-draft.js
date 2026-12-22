// 22.12: the server stored the booking but its answer was lost: after the reload the booking stands in the calendar and the
// notice «Yadda saxlanmayan qəbul» stayed beside it (for 2 days) — people wrote or called again.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed() });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    let lose = 1;
    await s.context.route("**/rest/v1/appts*", (r) => { if (r.request().method() === "POST" && lose) { lose = 0; r.fulfill = () => r.abort("connectionreset"); } return r.fallback(); });
    const d = L.bakuToday(6); await p.click("#fab"); await p.fill("#f-line", "Leyla 050 999 01 02 " + d.slice(8) + "." + d.slice(5, 7) + " 12:00 Əli"); await p.click('#sheet [data-act="save-appt"]');
    await p.waitForTimeout(700); check(s.db.appts.some((a) => a.name === "Leyla"), "the server has it");
    check(await p.locator(".draftbox").count() === 1, "until the server is asked the typing is kept and offered");
    await p.waitForFunction(() => !document.querySelector(".draftbox"), null, { timeout: 16000 }).catch(() => {});
    check(/Leyla/.test(await p.evaluate(() => document.querySelector("#cal").innerText)), "the booking is on the screen");
    check(await p.locator(".draftbox").count() === 0, "a booking that is on the server is not offered as unsaved: " + await p.locator(".draftbox").allInnerTexts());
    // a different typing is still kept: an edit that did not reach the server
    await p.click('#cal .ev:has-text("Leyla")'); await p.click('#sheet [data-act="edit-appt"]'); await p.fill("#f-note", "vacib qeyd");
    s.ctl.failWrite = "net"; await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(12500);
    check(await p.locator(".draftbox").count() === 1, "an edit that is not on the server stays offered");
  } finally { await s.close(); }
};
