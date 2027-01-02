// 30.12: (a) an agent who may not change a break of «Hamısı» (one specialist is closed for him) read «only the admin, the SALES AGENT and the specialist may»;
// (b) the admin's «Fasilələri kim dəyişə bilər»: a save the server refused went on standing in the window's list as if it were kept.
const L = require("../lib"), { check } = L;
const setts = async (p) => { await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300); };
const card = async (p) => { await setts(p); await p.locator('#main [data-act="brk-open"]:not([disabled])').first().click(); await p.waitForTimeout(400); };
const edit = async (p) => { await card(p); await p.click('#sheet [data-act="brk-edit-all"]'); await p.locator("#b-title").waitFor(); };
module.exports = async () => {
  const mk = (r) => { const db = L.seed(); db.breaks = [{ id: L.uuid(), title: "Namaz", start_time: "22:00", end_time: "22:30", reader_id: null, days: null, date_from: L.bakuToday(), date_to: null, skip: null, mday: null, created_at: "2026-11-01T00:00:00Z" }];
    db.app_settings = r ? [{ id: "brk_grants", value: { r }, updated_at: new Date().toISOString() }] : []; return db; };
  const run = async (who, db, f) => { const s = await L.open(who, { db }), p = s.page; p.setDefaultTimeout(15000); try { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500); await f(p, s); } finally { await s.close(); } };
  const A = L.seed().readers.filter((r) => !r.archived)[0].id;
  let db = mk({ [A]: [] }); const txt = async (p) => { await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(400); await p.locator("#cal .brk").first().click(); await p.locator("#sheet .detail").waitFor(); return p.textContent("#sheet"); };
  await run(L.AGENT, db, async (p) => { const t = await txt(p); check(/icazə verdiyi/.test(t) && !/satış agenti/.test(t), "who may change it: " + t); });
  db = mk(null);
  await run(L.OWNER, db, async (p, s) => { const row = '#sheet [data-act="brkgr-ed"][data-id="' + A + '"]';
    await setts(p); await p.click('#main [data-act="brkgr"]'); await p.waitForTimeout(600); await p.click(row); await p.waitForTimeout(600); await p.click('#sheet [data-act="brkgr-none"]'); s.ctl.failWrite = { status: 400, body: { code: "XX000", message: "refused" } };
    await p.click('#sheet [data-act="brkgr-save"]'); await p.waitForTimeout(1500);
    check(!db.app_settings.some((x) => x.id === "brk_grants"), "refused"); const t = await p.textContent(row); check(/bütün satış agentləri/.test(t), "the list shows what is really kept: " + t); });
};
