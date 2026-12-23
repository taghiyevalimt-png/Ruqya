// «Ayrıca» (the copy of one person's line): the line was looked for by the beginning of the name — for «Nurlana» the line
// «Nurlana (2) - …» of ANOTHER employee standing above her was copied, with that person's numbers.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), t = db.appts[0], B = L.uuid(), now = new Date().toISOString();
  db.staff.push({ id: B, name: "Nurlana (2)", role: "agent", want: null, created_at: now, hide_stats: false });
  db.appts = [0, 1, 2].map((i) => Object.assign({}, t, { id: L.uuid(), created_by: B, time: 10 + 2 * i + ":00", created_at: now })).concat([Object.assign({}, t, { id: L.uuid(), created_by: L.AGENT, reader_id: L.R2, created_at: now })]);
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__cp = ""; const f = document.execCommand; document.execCommand = function (c) { if (c === "copy") { window.__cp = document.activeElement.value; return true; } return f.apply(document, arguments); }; });
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
    await p.click('#main .pay[data-st^="sess-"] [data-act="st-copy-one"]'); await p.locator("#sheet .onerow").first().waitFor();
    const rows = await p.locator("#sheet .onerow").evaluateAll((l) => l.map((x) => x.querySelector("span").textContent)), got = {};
    for (let i = 0; i < rows.length; i++) { await p.locator("#sheet .onerow button").nth(i).click(); await p.waitForTimeout(80); got[rows[i]] = (await p.evaluate(() => window.__cp)).split("\n").pop(); }
    check(/^Nurlana - .*cəmi 1 seans$/.test(got["Nurlana"]), "«Nurlana» wrote 1 session, copied: «" + got["Nurlana"] + "»");
    check(/^Nurlana \(2\) - .*cəmi 3 seans$/.test(got["Nurlana (2)"]), "«Nurlana (2)»: " + got["Nurlana (2)"]);
  } finally { await s.close(); }
};
