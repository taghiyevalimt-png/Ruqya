// A specialist renamed: the column was saved, the line dropped before his account was (two requests). The message said «do it again», but
// saving the same name again had nothing to rename: the account kept the old name and he saw none of his sessions any more.
const { open, check, OWNER, SPEC, AGENT, seed, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(), s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    let cut = true; await p.route(/\/rest\/v1\/staff/, (r) => cut && r.request().method() === "PATCH" ? r.abort("connectionreset") : r.fallback());
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="edit-reader"][data-id="' + R1 + '"]'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", "Əli Həsənov"); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(1500);
    const nm = (id) => db.staff.find((x) => x.id === id).name;
    check(db.readers.find((x) => x.id === R1).name === "Əli Həsənov" && nm(SPEC) === "Əli", "the column is saved, the account is not");
    cut = false;
    if (!(await p.locator("#r-name").count())) await p.click('[data-act="edit-reader"][data-id="' + R1 + '"]');   // as the message says: once more
    await p.locator("#r-name").waitFor(); check(await p.inputValue("#r-name") === "Əli Həsənov", "the new name stands in the form");
    await p.click('#sheet [data-act="save-reader"]'); await p.waitForTimeout(1500);
    check(nm(SPEC) === "Əli Həsənov", "the second save renames the account too: " + nm(SPEC)); check(nm(AGENT) === "Nurlana", "nobody else");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
