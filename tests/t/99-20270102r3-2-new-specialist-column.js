// A new specialist's first window («Təqvimdə hansı mütəxəssissiniz?») stands open while the admin makes his column: the new name did not
// come into the list — only the other specialists' names to choose from. What was chosen already stays chosen.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), ME = "e1000000-0000-4000-8000-000000000002", C = "aaaaaaaa-0000-4000-8000-000000000009";
  const s = await L.open(ME, { db, rt: true });
  try {
    const p = s.page, opts = () => p.$$eval("#m-reader option", (o) => o.map((x) => x.textContent)); p.setDefaultTimeout(20000);
    await p.locator("#m-name").waitFor(); await p.click('[data-act="me-role"][data-id="specialist"]'); await p.locator("#m-reader").waitFor(); await p.waitForTimeout(2500);
    check((await opts()).length === 3 && await p.inputValue("#m-reader") === "", "nobody chosen at first: " + await opts());
    const row = { id: C, name: "Sahib", archived: false, created_at: new Date().toISOString(), color: null, price: 0, share: 0 }; db.readers.push(row); s.ctl.rt("INSERT", "readers", row);
    for (let i = 0; i < 40 && !(await opts()).includes("Sahib"); i++) await p.waitForTimeout(200);
    check((await opts()).includes("Sahib"), "the column just made is in the open window: " + await opts()); check(await p.inputValue("#m-reader") === "", "still nobody chosen");
    await p.selectOption("#m-reader", "Sahib"); const r2 = { ...row, id: C.slice(0, -1) + "8", name: "Vüsal" }; db.readers.push(r2); s.ctl.rt("INSERT", "readers", r2);
    for (let i = 0; i < 40 && !(await opts()).includes("Vüsal"); i++) await p.waitForTimeout(200);
    check((await opts()).includes("Vüsal") && await p.inputValue("#m-reader") === "Sahib", "another new column does not take the choice away: " + await p.inputValue("#m-reader"));
    await p.click('[data-act="save-me"]'); for (let i = 0; i < 40 && !db.staff.some((x) => x.id === ME); i++) await p.waitForTimeout(200);
    const me = db.staff.find((x) => x.id === ME); check(me && me.name === "Sahib" && me.want === "specialist", JSON.stringify(me)); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
