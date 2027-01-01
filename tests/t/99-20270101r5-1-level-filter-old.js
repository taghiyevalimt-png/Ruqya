// 01.01.2027: «Filtr» with only a level (✅ / ✅✅ / ✅✅✅) never asked for the two-year links: patients older than the loaded weeks were
// missing in «Pasiyentlər», and «Qayıtmayanlar» (always older) said «Filtrə uyğun heç nə yoxdur» for every level.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), b = db.appts[0]; db.appts = [];
  const mk = (name, phone, off, status, follow) => { const at = new Date(Date.now() + off * 864e5).toISOString(); db.appts.push(Object.assign({}, b, { id: L.uuid(), date: L.bakuToday(off), time: "10:00", name, phone, status, follow, created_at: at, updated_at: at })); };
  const two = (name, phone, follow) => { mk(name, phone, -200, "wait", 0); mk(name, phone, -190, "cancel", follow); };
  two("Bir Xatir", "050 234 56 11", 1); two("Uc Xatir", "050 234 56 13", 3); two("Xatirsiz", "050 234 56 14", 0);
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(800);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForFunction(() => /Xatirsiz/.test((document.querySelector("#plist") || { textContent: "" }).textContent));
    await p.click('[data-act="pf-open"]'); await p.click('#sheet [data-act="pf-tog"][data-g="l"][data-id="1"]'); await p.click('#sheet .btns [data-act="close"]');
    const see = async (id) => { await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForFunction(() => /Bir Xatir/.test((document.querySelector("#plist") || { textContent: "" }).textContent), null, { timeout: 3000 }).catch(() => {}); return p.textContent("#plist"); };
    for (const id of ["all", "lost"]) { const t = await see(id); check(/Bir Xatir/.test(t) && !/Uc Xatir|Xatirsiz/.test(t), id + " with ✅ alone: " + t.slice(-200)); }
    check(s.ctl.links === 1, "the links are read once: " + s.ctl.links); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
