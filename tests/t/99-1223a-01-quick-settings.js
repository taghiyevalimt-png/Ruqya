// 22.12 (b-05/b-06: setFresh) reads the whole row first and then writes it back. Two saves one after the other by the SAME admin on a
// slow line both read the old row: the second write goes out without the first change — the rights / hours given a moment ago were
// lost on the server and on the screen, after «Yadda saxlanıldı.»
const L = require("../lib"), { check } = L, A2 = "11111111-1111-4111-8111-111111111112";
module.exports = async () => {
  const db = L.seed(), now = new Date().toISOString(), bad = [];
  db.staff.push({ id: A2, name: "Aygün", role: "agent", want: null, created_at: now, hide_stats: false });
  db.app_settings = [{ id: "work", value: { r: {} }, updated_at: now }, { id: "edit_grants", value: { g: {} }, updated_at: now }];
  const s = await L.open(L.OWNER, { db }), p = s.page; p.setDefaultTimeout(6000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await s.context.route("**/rest/v1/app_settings*", async (r) => { await new Promise((z) => setTimeout(z, 1500)); return r.fallback(); });
    const row = (id) => db.app_settings.find((x) => x.id === id).value;
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(400);
    await p.click('[data-act="grants"]'); await p.waitForTimeout(700);
    for (const [who, whose] of [[L.AGENT, A2], [A2, L.AGENT]]) { await p.click('#sheet [data-act="grant-ed"][data-id="' + who + '"]'); await p.waitForTimeout(500); await p.waitForTimeout(150);
      await p.evaluate((k) => { document.querySelector('#sheet input[data-k="' + k + '"]').click(); }, whose); await p.click('#sheet [data-act="grant-save"]'); await p.waitForTimeout(250); }
    await p.waitForTimeout(7500);
    if (!(row("edit_grants").g[L.AGENT] && row("edit_grants").g[A2])) bad.push("rights of two agents saved one after the other, the server has " + Object.keys(row("edit_grants").g).length + " of 2");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(400);
    for (const r of [L.R1, L.R2]) { await p.click('[data-act="work"][data-id="' + r + '"]'); await p.waitForTimeout(400); await p.click('[data-act="work-save"]'); await p.waitForTimeout(300); }
    await p.waitForTimeout(7500);
    if (!(row("work").r[L.R1] && row("work").r[L.R2])) bad.push("hours of two specialists saved one after the other, the server has " + Object.keys(row("work").r).length + " of 2");
    check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
  check(!bad.length, bad.join("; "));
};
