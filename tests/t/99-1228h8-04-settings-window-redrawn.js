// «Yeni qəbul: müddət və xidmət» / «Kimlər görünsün» open with choices not saved yet: a load that brought another admin's change (of anything in
// the settings) drew the window again and the choices were gone.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), bad = []; db.app_settings = [{ id: "presets", value: { price: null, svc: {}, reader: {}, rsvc: {}, limit: {} } }, { id: "reg_hide", value: { ids: [] } }];
  const s = await L.open(L.OWNER, { db, rt: true }), row = (id) => (db.app_settings.find((x) => x.id === id) || {}).value;
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    let n = 0; const other = async () => { row("presets").svc.Masaj = [60 + 30 * ++n, null]; s.ctl.rt("UPDATE", "staff", db.staff[1], { id: L.AGENT }); await p.waitForTimeout(2500); };   // the staff line makes the phone load everything
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.click('[data-act="presets"]');
    await other(); if (await p.locator('#sheet select[data-ps="svc"][data-k="Masaj"]').inputValue() !== "90") bad.push("an untouched window follows the other admin");
    const sel = '#sheet select[data-ps="reader"][data-k="' + L.R1 + '"]'; await p.selectOption(sel, "120"); await other();
    if (await p.locator(sel).inputValue() !== "120") bad.push("«Yeni qəbul»: the choice is lost");
    await p.click('[data-act="ps-save"]'); await p.waitForTimeout(1200); const v = row("presets"); if ((v.reader[L.R1] || [])[0] !== 120 || v.svc.Masaj[0] !== 120) bad.push("saved: " + JSON.stringify(v));
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300); await L.goSec(p, "reg"); await p.click('[data-act="reg-vis"]'); const c = p.locator('#sheet input[data-k="' + L.AGENT + '"]'); await c.uncheck(); await other();
    if (await c.isChecked()) bad.push("«Kimlər görünsün»: the choice is lost");
    await p.click('[data-act="reg-vis-save"]'); await p.waitForTimeout(1200); if (!row("reg_hide").ids.includes(L.AGENT)) bad.push("reg_hide not saved");
    check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
