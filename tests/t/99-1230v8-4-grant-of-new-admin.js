// «Kim kimin seansını dəyişə bilər»: Nurlana may change Tahirə's sessions, then Tahirə became an admin. The right still worked and was
// counted («1 nəfərin seansları»), but the window showed no tick — the admin could neither see whose sessions nor take it back.
const { open, check, OWNER, AGENT, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), T = uuid(), now = new Date().toISOString(); db.staff.push({ id: T, name: "Tahirə", role: "admin", want: null, created_at: now, hide_stats: false });
  db.app_settings = [{ id: "edit_grants", value: { g: { [AGENT]: [T] } }, updated_at: now }];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="grants"]');
    const row = '#sheet [data-act="grant-ed"][data-id="' + AGENT + '"]'; check(/1 nəfər/.test(await p.textContent(row)), "one is counted"); await p.click(row); await p.waitForTimeout(500);
    const box = p.locator('#sheet input[data-k="' + T + '"]'); check(await box.count() === 1 && await box.isChecked(), "he is shown, ticked");
    await box.uncheck(); await p.click('#sheet [data-act="grant-save"]'); await p.waitForTimeout(700);
    check(!db.app_settings[0].value.g[AGENT], "taken back: " + JSON.stringify(db.app_settings[0].value)); check(/yalnız özününkü/.test(await p.textContent(row)), "and the list says so");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
