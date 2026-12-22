// 22.12: the last digits of a number («04 65») found nobody when they begin with 0 (one number of ten); «14 65» did.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], mk = (o) => db.appts.push(Object.assign({}, a, { id: L.uuid() }, o)); a.phone = "050 777 88 99";
  mk({ name: "Sıfır Xanım", phone: "055 814 04 65", time: "13:00" }); mk({ name: "Bir Xanım", phone: "055 814 14 66", time: "15:00" });
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1000);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(600);
    const q = async (t) => { await p.fill("#psearch, #q, input[type=search]", t); await p.waitForTimeout(500); return p.evaluate(() => document.querySelector("#plist").innerText); };
    check(/Bir Xanım/.test(await q("1466")), "last four digits 1466");
    for (const t of ["0465", "04 65"]) { const r = await q(t); check(/Sıfır Xanım/.test(r) && !/Bir Xanım/.test(r), "last four digits " + t + " find the patient: " + r.slice(0, 120)); }
    const r3 = await q("050"); check(/Test Pasiyent/.test(r3) && !/Xanım/.test(r3), "«050» is still the beginning of a number: " + r3.slice(0, 160));
  } finally { await s.close(); }
};
