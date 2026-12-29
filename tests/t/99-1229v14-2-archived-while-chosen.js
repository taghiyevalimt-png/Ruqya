// The list view of a phone where one specialist is chosen; an admin takes him off the list on another phone: only the taken-off one stayed in the list,
// the other specialists were missing with nobody pressed below, until the next whole copy (up to 3 hours). Now everybody is shown again.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts.push(Object.assign({}, db.appts[0], { id: L.uuid(), reader_id: L.R2, name: "Ikinci Pasiyent", phone: "050 234 56 78", time: "12:00" }));
  const s = await L.open(L.AGENT, { db, rt: true });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    await p.click('[data-act="view"][data-id="list"]'); await p.click('#spbar [data-act="filter"][data-id="' + L.R1 + '"]'); await p.waitForTimeout(600);
    check(!(await p.locator("#main").innerText()).includes("Ikinci"), "the filter works");
    const r = db.readers.find((x) => x.id === L.R1); r.archived = true; s.ctl.rt("UPDATE", "readers", r, { id: r.id }); await p.waitForTimeout(1500);
    const t = await p.locator("#main").innerText(); check(t.includes("Ikinci"), "the day looks empty: " + t.slice(0, 200));
    check(await p.locator('#spbar [data-id="all"][aria-pressed="true"]').count() === 1, "«Hamısı» is pressed"); check(!s.errors.length, s.errors.join("; "));
  } finally { await s.close(); }
};
