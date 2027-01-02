// Two admins and the SAME person: the hours window (Zeyd) and the rights window (an agent) were open here while another admin changed another
// day / another tick of that person; saving here put the old day and the old tick back. Only what was changed here is changed.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), A2 = "33333333-3333-4333-8333-333333333333", A3 = "44444444-4444-4444-8444-444444444444", bad = [], W = () => { const d = {}; for (let i = 1; i <= 6; i++) d[i] = ["10:00", "20:00"]; return d; };
  [[A2, "Nərmin"], [A3, "Aytən"]].forEach(([id, name]) => db.staff.push({ id, name, role: "agent", want: null, created_at: "2026-11-01T00:00:00Z", hide_stats: false }));
  db.app_settings = [{ id: "work", value: { r: { [L.R1]: W() } } }, { id: "edit_grants", value: { g: { [L.AGENT]: [A3] } } }];
  const s = await L.open(L.OWNER, { db }), row = (id) => db.app_settings.find((x) => x.id === id);
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.click('[data-act="work"][data-id="' + L.R1 + '"]');
    const o = W(); o[1] = ["14:00", "18:00"]; delete o[3]; row("work").value = { r: { [L.R1]: o } };
    await p.selectOption("#wk-s-2", "12:00"); await p.uncheck("#wk-on-5"); await p.check("#wk-on-7"); await p.click('[data-act="work-save"]'); await p.waitForTimeout(1200);
    const w = row("work").value.r[L.R1];
    if (!(w[2][0] === "12:00" && !w[5] && w[7])) bad.push("own days: " + JSON.stringify(w)); if (!(w[1][0] === "14:00" && !w[3])) bad.push("the other admin's days are undone: " + JSON.stringify(w));
    await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="grants"]'); await p.click('[data-act="grant-ed"][data-id="' + L.AGENT + '"]'); await p.waitForTimeout(500);
    row("edit_grants").value = { g: { [L.AGENT]: [A2] } };   // the other admin: Nərmin on, Aytən off
    await p.check('#sheet input[data-k="' + L.SPEC + '"]'); await p.click('[data-act="grant-save"]'); await p.waitForTimeout(1200);
    let g = row("edit_grants").value.g[L.AGENT] || []; if (!g.includes(L.SPEC)) bad.push("own tick: " + g); if (!g.includes(A2) || g.includes(A3)) bad.push("the other admin's ticks are undone: " + g);
    // everything taken off is still taken off
    await p.click('[data-act="grant-ed"][data-id="' + L.AGENT + '"]'); await p.waitForTimeout(500); for (const k of [L.SPEC, A2]) await p.uncheck('#sheet input[data-k="' + k + '"]'); await p.click('[data-act="grant-save"]'); await p.waitForTimeout(1200);
    g = row("edit_grants").value.g[L.AGENT]; if (g && g.length) bad.push("taken off, still there: " + g);
    check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
