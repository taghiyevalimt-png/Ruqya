// «Kim kimin seansını dəyişə bilər»: a right given to Tahirə, who is an admin now, and to Zəhra, whose role was taken away. The button said
// «2 icazə», the window listed neither: the rights could not be taken back, and worked again as soon as they became agents.
const { open, check, OWNER, AGENT, SPEC, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), T = uuid(), Z = uuid(), now = new Date().toISOString();
  db.staff.push({ id: T, name: "Tahirə", role: "admin", want: null, created_at: now, hide_stats: false }, { id: Z, name: "Zəhra", role: null, want: null, created_at: now, hide_stats: false });
  db.app_settings = [{ id: "edit_grants", value: { g: { [T]: [AGENT], [Z]: [AGENT] } }, updated_at: now }];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]');
    check(/2 icazə/.test(await p.textContent('#main [data-act="grants"]')), "two on the button"); await p.click('#main [data-act="grants"]');
    for (const k of [T, Z]) {
      const row = '#sheet [data-act="grant-ed"][data-id="' + k + '"]'; check(await p.locator(row).count() === 1 && /1 nəfər/.test(await p.textContent(row)), "listed with the right: " + k);
      await p.click(row); await p.waitForTimeout(500); await p.uncheck('#sheet input[data-k="' + AGENT + '"]'); await p.click('#sheet [data-act="grant-save"]'); await p.waitForTimeout(700);
      check(!db.app_settings[0].value.g[k], "taken back: " + JSON.stringify(db.app_settings[0].value)); check(await p.locator(row).count() === 0, "and not listed any more");
    }
    check(await p.locator('#sheet [data-act="grant-ed"]').count() === 2 && await p.locator('#sheet [data-act="grant-ed"][data-id="' + SPEC + '"]').count() === 1, "the others as before");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
