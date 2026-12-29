// A specialist's column typed «Aydin» and corrected by an admin to «Aydın»: for the app it was «the same name», so the specialist's own
// account was not renamed; the server compares i and ı as different letters — he saw none of his bookings, on an empty calendar.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), acc = () => db.staff.find((x) => x.id === L.SPEC), col = () => db.readers.find((x) => x.id === L.R1);
  col().name = "Aydin"; acc().name = "Aydin";
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    const ren = async (n) => { await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.click('[data-act="edit-reader"][data-id="' + L.R1 + '"]'); await p.fill("#r-name", n); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(1500); };
    await ren("Aydın");
    check(col().name === "Aydın", "the column: " + col().name); check(acc().name === "Aydın", "the specialist's account kept the old name: " + acc().name);
    check(db.staff.find((x) => x.id === L.AGENT).name === "Nurlana", "nobody else is renamed"); check(!s.errors.length, s.errors.join("; "));
    // «Aydin» again, but an agent has exactly that name: said before anything is saved
    db.staff.find((x) => x.id === L.AGENT).name = "Aydin"; await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500); await ren("Aydin");
    check(await p.locator("#r-err:not([hidden])").count() === 1 && col().name === "Aydın" && acc().name === "Aydın", "a name taken by an agent: " + col().name + " / " + acc().name);
  } finally { await s.close(); }
  const q = await L.open(L.SPEC, { db });
  try { await q.page.locator("#tabs:not([hidden])").waitFor(); await q.page.waitForTimeout(1500); check((await q.page.locator("#main").innerText()).includes("Test"), "the specialist sees his booking"); } finally { await q.close(); }
};
