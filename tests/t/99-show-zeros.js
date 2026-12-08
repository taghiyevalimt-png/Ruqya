// Owner 22.11 (second note): «show it even without that» — a specialist has Kassa even before the admin added any
// product; statistics show every service (and every worker, every product) also with zero.
const { open, check, OWNER, SPEC, seed } = require("../lib");
module.exports = async () => {
  const db = seed();
  let s;
  // (07.12: Kassa removed by the owner — the specialist part about an empty product list is gone)
  s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3000);
    await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="month"]'); await p.waitForTimeout(400);
    const h = await p.evaluate(() => [...document.querySelectorAll('[data-st^="big-"] th.v span')].map((x) => x.textContent.trim()));
    check(["Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel", "Ofis", "Onlayn", "Ünvan"].every((x) => h.includes(x)) && !h.includes("Psixoloq"), "every service and place even in a month with nothing: " + h);
    const rows = await p.evaluate(() => [...document.querySelectorAll('[data-st^="big-"] tbody tr td:first-child')].map((x) => x.textContent.trim()));
    check(rows.includes("Nurlana") && rows.includes("Əli") && rows.includes("Admin"), "every worker is a row: " + rows);
    check(!s.errors.length, "admin: no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
