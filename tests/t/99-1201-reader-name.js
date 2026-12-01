// 01.12 (errors that may come): the column's name is tidied in the app as in the database (NFC, any run of spaces —
// also a no-break one from a pasted text — one space, ends trimmed), so the screen shows what is stored and the
// specialist chosen for it gets the same name (the link is by name).
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const db = seed(); const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400);
    await p.click('[data-act="new-reader"] >> nth=0'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", "  Nərgiz   Qasımova "); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(1500);
    const r = db.readers.find((x) => /Nərgiz/.test(x.name));
    check(r && r.name === "Nərgiz Qasımova", "stored tidy: " + JSON.stringify(r && r.name));
    // an existing column with the same name but other spaces counts as the same name
    await p.click('[data-act="new-reader"] >> nth=0'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", "Nərgiz   Qasımova"); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(600);
    const err = await p.evaluate(() => { const e = document.getElementById("r-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/artıq var/.test(err) && db.readers.filter((x) => /Nərgiz/.test(x.name)).length === 1, "the same name with other spaces is a duplicate: " + err);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
