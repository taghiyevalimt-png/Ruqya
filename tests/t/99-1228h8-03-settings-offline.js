// Without internet «Qrafik», «Yeni qəbul», the rights and «Kimlər görünsün» closed the window (with «… yadda saxlanıldı») and lost what
// was chosen. Now: «no internet» at once, the window stays as it is and is saved when the internet is back.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), bad = []; db.app_settings = [{ id: "presets", value: { price: null, svc: {}, reader: {}, rsvc: {}, limit: {} } }];
  const s = await L.open(L.OWNER, { db }), row = (id) => (db.app_settings.find((x) => x.id === id) || {}).value;
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    const cx = p.context(), off = async (v) => { await cx.setOffline(v); s.ctl.offline = v; await p.waitForTimeout(500); };
    const go = async (sec, open, change, save, kept, saved, name) => {
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="' + sec + '"]'); await p.click(open); await p.waitForTimeout(600); await change(); await off(true); await p.click(save); await p.waitForTimeout(500);
      const txt = await p.evaluate(() => document.body.innerText); if (/yadda saxlanıldı/i.test(txt)) bad.push(name + ": «saved» without internet");
      if (!(await kept().catch(() => false))) bad.push(name + ": what was chosen is lost"); await off(false); await p.waitForTimeout(1500);
      if (await p.locator(save).count()) { await p.click(save); await p.waitForTimeout(1200); } if (!saved()) bad.push(name + ": not saved after the internet is back");
      const c = p.locator('#sheet [data-act="close"]'); if (await c.isVisible().catch(() => false)) await c.click(); await p.waitForTimeout(400); };
    const T = { timeout: 1500 };
    await go("spec", '[data-act="work"][data-id="' + L.R1 + '"]', () => p.selectOption("#wk-s-1", "12:00"), '[data-act="work-save"]', async () => (await p.locator("#wk-s-1").inputValue(T)) === "12:00", () => { const w = row("work"); return w && w.r[L.R1][1][0] === "12:00"; }, "Qrafik");
    const sel = '#sheet select[data-ps="reader"][data-k="' + L.R1 + '"]';
    await go("spec", '[data-act="presets"]', () => p.selectOption(sel, "60"), '[data-act="ps-save"]', async () => (await p.locator(sel).inputValue(T)) === "60", () => (row("presets").reader[L.R1] || [])[0] === 60, "Yeni qəbul");
    const c1 = '#sheet input[data-k="' + L.SPEC + '"]';
    await go("staff", '[data-act="grants"]', async () => { await p.click('[data-act="grant-ed"][data-id="' + L.AGENT + '"]'); await p.waitForTimeout(500); await p.check(c1); }, '[data-act="grant-save"]', () => p.locator(c1).isChecked(T), () => { const g = row("edit_grants"); return g && (g.g[L.AGENT] || []).includes(L.SPEC); }, "rights");
    check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
