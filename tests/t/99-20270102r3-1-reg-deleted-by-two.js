// Two admins delete the same registration at the same moment: the second one's request finds nothing, his phone put the number back on
// the screen — and into «Qeydiyyat» statistics — and nothing read the registrations again for up to half an hour.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), id = (n) => "99999999-0000-4000-8000-00000000000" + n, at = new Date(Date.now() - 3600e3).toISOString();
  db.registrations = [1, 2, 3].map((n) => ({ id: id(n), phone: "055 310 20 0" + n, created_by: L.AGENT, created_at: at }));
  const s = await L.open(L.OWNER, { db, rt: true });
  try {
    const p = s.page, has = (n) => p.locator('[data-act="reg-del"][data-id="' + id(n) + '"]').count(); p.setDefaultTimeout(20000);
    await p.locator("#tabs:not([hidden])").waitFor(); await p.click('#tabs [data-tab="reg"]'); await p.locator('[data-act="reg-del"]').nth(2).waitFor(); await p.waitForTimeout(1500);
    await p.click('[data-act="reg-del"][data-id="' + id(1) + '"]'); await p.locator('#sheet [data-act="reg-del-go"]').waitFor();
    // the other admin's tap a moment before: the row is gone on the server, his live line says so while this request is on its way
    let hold = true; await s.context.route(/registrations\?/, async (r) => { if (hold && r.request().method() === "DELETE") { hold = false; await new Promise((z) => setTimeout(z, 1500)); } await r.fallback(); });
    db.registrations = db.registrations.filter((x) => x.id !== id(1)); await p.click('#sheet [data-act="reg-del-go"]'); s.ctl.rt("DELETE", "registrations", null, { id: id(1) });
    for (let i = 0; i < 60 && (await has(1) || i < 20); i++) await p.waitForTimeout(200);
    check(!await has(1) && await has(2) && await has(3), "the deleted number is not put back on the screen");
    // a deletion that did not reach the server still comes back to be deleted again
    await p.click('[data-act="reg-del"][data-id="' + id(2) + '"]'); await p.locator('#sheet [data-act="reg-del-go"]').waitFor(); s.ctl.failWrite = { status: 500, body: { code: "XX000", message: "busy" } }; await p.click('#sheet [data-act="reg-del-go"]');
    for (let i = 0; i < 60 && !await has(2); i++) await p.waitForTimeout(200); check(await has(2), "a deletion refused by the server: the number is on the screen again");
    await p.click('[data-act="reg-del"][data-id="' + id(3) + '"]'); await p.click('#sheet [data-act="reg-del-go"]'); await p.waitForTimeout(1500); check(!await has(3) && db.registrations.length === 1, "an ordinary deletion as before");
    check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
