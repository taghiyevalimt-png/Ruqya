// 30.12: «Qeydiyyat»: «+994 50 234 56 7» (a digit missing) or with one too many was written as a foreign number and counted; the right
// number written after it was one more registration. «+994 050 …» stays one number: 050 234 56 78.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.registrations = [];
  const s = await L.open(L.AGENT, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(800);
    const add = async (v) => { await p.fill("#reg-phone", v); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(700); return db.registrations.map((r) => r.phone).join(); };
    check((await add("+994 50 234 56 7")) === "", "a digit missing: refused: " + db.registrations.map((r) => r.phone));
    check(await p.locator("#reg-err").isVisible(), "and said so");
    check((await add("+994 50 234 56 789")) === "", "a digit too many: refused: " + db.registrations.map((r) => r.phone));
    check((await add("+994 050 234 56 78")) === "050 234 56 78", "with the 0 after 994: " + db.registrations.map((r) => r.phone));
    check((await add("+90 532 123 45 68")) === "050 234 56 78,+905321234568", "a foreign number as before: " + db.registrations.map((r) => r.phone));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
