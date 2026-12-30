// 30.12: «Qayıtmayanlar» wrote «340 pasiyent…» and showed the first 300: those away the longest could not be reached and nothing said so.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), b = db.appts[0]; db.appts = [];
  for (let i = 0; i < 340; i++) { const at = new Date(Date.now() - (100 + i) * 864e5).toISOString(); db.appts.push(Object.assign({}, b, { id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-100 - i), time: "10:00", status: "wait", name: "Pasiyent " + (1000 + i), phone: "050 23" + (10000 + i), created_at: at, updated_at: at })); }
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="lost"]'); await p.locator("#plist .card").first().waitFor(); await p.waitForTimeout(500);
    const n = () => p.locator("#plist .card").count();
    check(/340/.test(await p.textContent("#plist")), "the number of all is written"); check((await n()) === 300, "300 at first: " + (await n()));
    const m = p.locator('#plist [data-act="cx-more"]'); check((await m.count()) === 1 && /40/.test(await m.textContent()), "a button for the other 40");
    if (await m.count()) await m.click(); await p.waitForTimeout(400);
    check((await n()) === 340 && (await m.count()) === 0, "all 340 after it: " + (await n()));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
