// 31.12: «Pasiyentlər → Təsdiq» in Azerbaijani: the number of confirmed ones had «-i» after every number: «6 qəbuldan 3-i», «0-i», «6-i»
// (right: 3-ü, 0-ı, 6-sı). Russian is unchanged.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const want = { 0: "0-ı", 1: "1-i", 2: "2-si", 3: "3-ü", 4: "4-ü", 6: "6-sı", 9: "9-u", 10: "10-u" }, bad = [];
  const db = L.seed(), a = db.appts[0]; db.appts = [];
  for (let i = 0; i < 11; i++) db.appts.push(Object.assign({}, a, { id: L.uuid(), name: "Pasiyent " + i, phone: "050 234 56 " + (10 + i), date: "2027-01-01", time: 10 + i + ":00", duration: 60, confirmed: false, created_at: "2026-12-28T08:00:00Z", updated_at: "2026-12-28T08:00:00Z" }));
  const s = await L.open(L.OWNER, { db, clock: "2026-12-31T08:00:00Z" }), p = s.page; p.setDefaultTimeout(15000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="conf"]'); await p.locator("#plist .card").first().waitFor();
    for (let n = 0; n <= 10; n++) {
      const t = await p.evaluate(() => [].map.call(document.querySelectorAll("#plist .hint"), (x) => x.textContent).filter((x) => /qəbuldan/.test(x))[0] || "");
      if (want[n] && t.indexOf("11 qəbuldan " + want[n] + " təsdiqlənib.") !== 0) bad.push(n + ": " + t.slice(0, 40));
      if (n < 10) { await p.locator('#plist .card:not(.confd) [data-act="conf"]').first().click(); await p.waitForFunction((k) => document.querySelectorAll("#plist .card.confd").length >= k, n + 1); await p.waitForTimeout(1600); }
    }
    await p.evaluate(() => localStorage.setItem("ruqya.lang", "ru")); await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="conf"]'); await p.locator("#plist .card").first().waitFor(); const ru = await p.textContent("#plist");
    if (!/Подтверждено 10 из 11\./.test(ru)) bad.push("ru: " + ru.slice(0, 300));
    check(!bad.length, bad.join("\n")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
