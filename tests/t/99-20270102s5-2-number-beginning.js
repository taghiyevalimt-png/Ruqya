// 02.01.2027: a number is typed from its beginning: after «0» or «+994» the search said «Heç kim tapılmadı. Adı və ya nömrəni yoxlayın»,
// though every number begins so. Until the first digit that tells numbers apart the whole list stays.
const { open, check, seed, OWNER, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(); db.appts.push({ ...db.appts[0], id: uuid(), time: "15:00", name: "İkinci Pasiyent", phone: "+994 55 222 33 44" });
  const s = await open(OWNER, { db }), p = s.page; p.setDefaultTimeout(15000);
  const find = async (q) => { await p.fill("#q", q); await p.waitForTimeout(600); return p.evaluate(() => [...document.querySelectorAll("#plist .prow b")].map((e) => e.textContent).sort().join()); };
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.click('#tabs [data-tab="patients"]'); await p.waitForFunction(() => document.querySelectorAll("#plist .prow").length === 2);
    const all = "Test Pasiyent,İkinci Pasiyent".split(",").sort().join();
    for (const q of ["0", "00", "+", "+994", "994", "00994", "+994 (0)"]) check(await find(q) === all, "«" + q + "»: everybody: " + await find(q));
    check(await find("05") === all && await find("055") === "İkinci Pasiyent" && await find("+994 5") === all && await find("+994 50") === "Test Pasiyent", "the next digits choose");
    for (const q of ["077", "-", ".", "0 a", "yoxdur"]) check(await find(q) === "", "nobody: «" + q + "»");
    check(!s.errors.length, "page errors: " + s.errors);
  } finally { await s.close(); }
};
