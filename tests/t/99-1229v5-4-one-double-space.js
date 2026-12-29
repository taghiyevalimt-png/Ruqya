// «Ayrıca»: an employee whose name has two spaces inside («Nurlana  Quliyeva», easy to type on a phone) was missing in the
// window for «Kim neçə seans yazıb» — the name on the screen was compared with one space, the text kept two.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.staff.forEach((x) => { if (x.id === L.AGENT) x.name = "Nurlana  Quliyeva"; });
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
    for (const k of ["sess-", "read-", "big-"]) {
      const n = await p.locator('#main .pay[data-st^="' + k + '"] tbody tr').count(); await p.click('#main .pay[data-st^="' + k + '"] [data-act="st-copy-one"]'); await p.locator("#sheet .onerow").first().waitFor();
      const l = await p.locator("#sheet .onerow span").allTextContents(); check(l.length === n, k + ": " + n + " people in the table, " + l.length + " in «Ayrıca»: " + l.join(", "));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    }
  } finally { await s.close(); }
};
