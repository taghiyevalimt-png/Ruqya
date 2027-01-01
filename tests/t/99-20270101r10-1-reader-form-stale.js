// Two admins: one has «Mütəxəssisi dəyiş» open, the other renames that specialist meanwhile. «Yadda saxla» with nothing typed put the old
// name back — into the column and into the specialist's own account. What was not touched is saved as it is now (as in the staff window).
const { open, check, OWNER, SPEC, R1, seed } = require("../lib");
module.exports = async () => {
  const db = seed(), s = await open(OWNER, { db, rt: true });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="spec"]');
    const row = '#main [data-act="edit-reader"][data-id="' + R1 + '"]', rd = () => db.readers.find((x) => x.id === R1), st = () => db.staff.find((x) => x.id === SPEC);
    await p.click(row); await p.locator("#r-name").waitFor();
    rd().name = "Əli Həsənov"; s.ctl.rt("UPDATE", "readers", { ...rd() }); st().name = "Əli Həsənov"; s.ctl.rt("UPDATE", "staff", { ...st() });   // the other admin
    await p.waitForFunction(() => /Əli Həsənov/.test(document.querySelector("#main").textContent));
    check(await p.inputValue("#r-name") === "Əli", "the open window is left alone");
    await p.click('#sheet [data-act="save-reader"]'); await p.waitForTimeout(1500);
    check(rd().name === "Əli Həsənov" && st().name === "Əli Həsənov", "the other admin's name stays: " + rd().name + " / " + st().name);
    // a name really typed is saved
    await p.click(row); await p.locator("#r-name").waitFor(); await p.fill("#r-name", "Əli Quliyev"); await p.click('#sheet [data-act="save-reader"]'); await p.waitForTimeout(1500);
    check(rd().name === "Əli Quliyev" && st().name === "Əli Quliyev", "a typed name is saved: " + rd().name + " / " + st().name);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
