// Two admins (as 99-1222b-05/06 for the hours and the rights): «Kimlər görünsün» (reg_hide) and «Yeni qəbul: müddət və
// xidmət» (presets) were written whole from this phone's copy — what another admin had just set for someone else was undone.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), A2 = "33333333-3333-4333-8333-333333333333", bad = []; db.staff.push({ id: A2, name: "Nərmin", role: "agent", want: null, created_at: "2026-11-01T00:00:00Z", hide_stats: false });
  db.app_settings = [{ id: "reg_hide", value: { ids: [] } }, { id: "presets", value: { price: null, svc: { Masaj: [60, null] }, reader: {}, rsvc: {}, limit: {} } }];
  const s = await L.open(L.OWNER, { db }), row = (id) => db.app_settings.find((x) => x.id === id).value;
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // the other admin, a moment ago (this phone has not heard of it yet)
    db.app_settings.find((x) => x.id === "reg_hide").value = { ids: [A2] };
    db.app_settings.find((x) => x.id === "presets").value = { price: null, svc: { Masaj: [60, null] }, reader: { [L.R2]: [120, null] }, rsvc: { [L.R2]: "Hicama" }, limit: {} };
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300); await L.goSec(p, "reg"); await p.click('[data-act="reg-vis"]');
    await p.locator('#sheet input[data-k="' + L.AGENT + '"]').uncheck(); await p.click('[data-act="reg-vis-save"]'); await p.waitForTimeout(1200);
    const ids = row("reg_hide").ids; if (!(ids.includes(A2) && ids.includes(L.AGENT))) bad.push("«Kimlər görünsün»: Nərmin, hidden by the other admin, is shown again: " + JSON.stringify(ids));
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.click('[data-act="presets"]');
    await p.selectOption('#sheet select[data-ps="reader"][data-k="' + L.R1 + '"]', "60"); await p.click('[data-act="ps-save"]'); await p.waitForTimeout(1200);
    const v = row("presets"); if (!(v.reader[L.R1] && v.reader[L.R1][0] === 60)) bad.push("own change not saved " + JSON.stringify(v));
    if (!(v.reader[L.R2] && v.reader[L.R2][0] === 120 && v.rsvc[L.R2] === "Hicama")) bad.push("the other admin's length and service of İlkin are gone: " + JSON.stringify(v));
    if (!v.svc.Masaj) bad.push("Masaj lost");
    // taking a value off still works
    await p.click('[data-act="presets"]'); await p.selectOption('#sheet select[data-ps="svc"][data-k="Masaj"]', ""); await p.selectOption('#sheet select[data-rsvc="' + L.R2 + '"]', ""); await p.click('[data-act="ps-save"]'); await p.waitForTimeout(1200);
    const w = row("presets"); if (w.svc.Masaj || w.rsvc[L.R2]) bad.push("an emptied value stayed " + JSON.stringify(w));
    check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
