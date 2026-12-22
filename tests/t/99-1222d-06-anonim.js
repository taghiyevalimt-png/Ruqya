// 22.12: the bookings of patients whose data was deleted («Anonim», no number) stood in «Nömrəsiz» («write the number»), and all of them
// together were one ⭐VIP patient «Anonim», also in «Qayıtmayanlar».
const { open, check, OWNER, seed, bakuToday } = require("../lib");
module.exports = async () => {
  const run = async (days) => { const db = seed(), b = db.appts[0]; db.appts = days.map((d, i) => Object.assign({}, b, { id: b.id.slice(0, -2) + String(10 + i), name: "Anonim", phone: "", date: bakuToday(d) }));
    const s = await open(OWNER, { db }); try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
      const at = async (id) => { await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForTimeout(500); return p.evaluate(() => [...document.querySelectorAll("#plist .card, #plist .prow")].map((e) => e.innerText.replace(/\s+/g, " ")).join(" | ")); };
      return { all: await at("all"), lost: await at("lost"), no: await at("nophone") }; } finally { await s.close(); } };
  const a = await run([-1, -2, -3, -4, -5, -6]), b = await run([-100, -101]), bad = [];
  if (/VIP/.test(a.all)) bad.push("VIP: " + a.all); if (/Anonim/.test(a.no)) bad.push("«Nömrəsiz»: " + a.no.slice(0, 90)); if (/Anonim/.test(b.lost)) bad.push("«Qayıtmayanlar»: " + b.lost);
  check(!bad.length, bad.join("; "));
};
