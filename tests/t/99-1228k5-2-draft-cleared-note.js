// A note was cleared in «Dəyiş», the save failed (no line), «Geri aç» brought the old note back: saved again, it stayed for ever.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts[0].note = "köhnə qeyd"; const id = db.appts[0].id;
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(10000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1000);
    await p.click('#cal [data-act="view-appt"][data-id="' + id + '"]'); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-note").waitFor(); await p.waitForTimeout(300);
    await p.fill("#f-name", "Yeni Ad"); await p.fill("#f-note", ""); s.ctl.failWrite = "net"; await p.click('#sheet [data-act="save-appt"]');
    await p.locator('[data-act="draft-open"]').first().click(); await p.locator("#f-note").waitFor(); await p.waitForTimeout(400);
    check(await p.inputValue("#f-name") === "Yeni Ad", "the typed name is back"); check(await p.inputValue("#f-note") === "", "the cleared note came back: " + await p.inputValue("#f-note"));
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    const a = db.appts.find((x) => x.id === id) || s.db.appts.find((x) => x.id === id); check(a.name === "Yeni Ad" && a.note === "", "saved: " + JSON.stringify([a.name, a.note]));
  } finally { await s.close(); }
};
