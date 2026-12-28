// 28.12: a booking deleted, the app left for a second (WhatsApp) and opened again: the delete was sent on leaving, but
// «Geri al» still stood on the screen and did nothing. It is not shown any more; without leaving it works as before.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { clock: L.bakuToday() + "T05:00:00Z" });
  try {
    const p = s.page, id = s.db.appts[0].id; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1000);
    const del = async () => { await p.click('#cal [data-act="view-appt"][data-id="' + id + '"]'); const d = p.locator('#sheet [data-act="del-appt"]'); await d.click(); await p.waitForTimeout(750); await d.click(); await p.waitForTimeout(300); };
    await del(); check(await p.isVisible("#undo.on"), "«Geri al» is offered");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(400);
    check(await p.locator('#cal .ev[data-id="' + id + '"]').count() === 1 && s.db.appts.length === 1, "«Geri al» brings it back");
    await del();
    for (const h of [true, false]) { await p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h); await p.waitForTimeout(500); }
    check(s.db.appts.length === 0, "the delete went to the server when the app was left");
    check(!(await p.isVisible("#undo.on")), "no «Geri al» that does nothing");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
