// 30.11 (bug hunt): a specialist's own account is linked to his calendar column by the name only. Renaming the column
// in «Ayarlar → Mütəxəssislər» (say «Əli» → «Əli Həsənov», to tell two apart) changed the column alone: the account
// kept the old name, the link broke without a word — he saw none of his sessions any more, his notices stopped.
// Now the linked account is renamed with the column; an account of another role with the old name is left alone.
const { open, check, OWNER, SPEC, AGENT, seed, R1 } = require("../lib");
module.exports = async () => {
  const db = seed();
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
    await p.click('[data-act="edit-reader"][data-id="' + R1 + '"]'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", "Əli Həsənov"); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(1500);
    const r = db.readers.find((x) => x.id === R1), sp = db.staff.find((x) => x.id === SPEC), ag = db.staff.find((x) => x.id === AGENT);
    check(r.name === "Əli Həsənov", "the column renamed: " + r.name);
    check(sp.name === "Əli Həsənov", "the linked specialist's account renamed with it: " + sp.name);
    check(ag.name !== "Əli Həsənov", "other accounts untouched: " + ag.name);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // the specialist sees his sessions after the rename (the link holds)
  const s2 = await open(SPEC, { db });
  try {
    const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const txt = await p.evaluate(() => document.getElementById("main").textContent);
    check(/Test Pasiyent/.test(txt), "the specialist still sees his session after the rename");
  } finally { await s2.close(); }
};
