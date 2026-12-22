// 22.12: a specialist renamed to the name of an agent lost his sessions (the column was renamed, his account refused).
// hunt: an admin renames a specialist's column to a name that an account of another role already has
const { open, check, OWNER, SPEC, AGENT, seed, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(); const ag = db.staff.find((x) => x.id === AGENT);
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
    await p.click('[data-act="edit-reader"][data-id="' + R1 + '"]'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", ag.name); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(1500);
    const r = db.readers.find((x) => x.id === R1), sp = db.staff.find((x) => x.id === SPEC);
    check(r.name !== ag.name, "the column keeps its name: a name of another employee is refused before anything is saved");
  } finally { await s.close(); }
};
