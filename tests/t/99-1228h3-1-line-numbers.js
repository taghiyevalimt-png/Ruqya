// 28.12: «Bir sətirlə yaz» with the new rule of the number. A count before the number or another country's number without «+»
// left a cut number that still looked real («5 050 234 56», «90 532 234 56» — somebody else's) and it was saved; a foreign number
// swallowed the digits after it; a number copied with invisible signs, «–» or dots was not found.
const L = require("../lib"), { check } = L;
const CASES = [ // line, number, name, not understood
  ["Aysel 5 050 234 56 78 sabah 14:00", "050 234 56 78", "Aysel", /5$/],
  ["Aysel 25 050 234 56 78 14:00", "050 234 56 78", "Aysel", /25$/],
  ["Aysel 8 050 234 56 78 14:00", "8 050 234 56 78", "Aysel", null],
  ["Aysel 90 532 234 56 78 sabah 14:00", "90 532 234 56 78", "Aysel", null],
  ["Aysel 7 912 345 67 89 sabah 14:00", "7 912 345 67 89", "Aysel", null],
  ["Aysel +7 912 345 67 89 2 14:00", "+7 912 345 67 89", "Aysel", /2$/],
  ["Aysel +90 532 234 56 78 14 14:00", "+90 532 234 56 78", "Aysel", /14$/],
  ["Aysel +49 1512 3456789 3 yanvar 2027 14:00", "+49 1512 3456789", "Aysel", null],
  ["Aysel \u202a+994\u00a050\u00a0234\u00a056\u00a078\u202c sabah 14:00", "+994 50 234 56 78", "Aysel", null],
  ["Aysel 050\u2011234\u201156\u201178 sabah 14:00", "050-234-56-78", "Aysel", null],
  ["Aysel 050.234.56.78 05.01.2027 14.30", "050 234 56 78", "Aysel", null],
  ["Aysel 050 234 56 78 055 345 67 89 sabah 14:00", "050 234 56 78", "Aysel", /055 345 67 89$/],
  ["Aysel 0000000000 sabah 14:00", "0000000000", "Aysel", null],
  ["Aysel 050 234 56 7 sabah 14:00", "050 234 56 7", "Aysel", null],
  ["Aysel 678 sabah 14:00", "", "Aysel", /678$/],
];
module.exports = async () => {
  const t = L.bakuToday(), db = L.seed(); db.appts = [];
  const s = await L.open(L.AGENT, { db, clock: t + "T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(10000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    for (const [line, phone, name, bad] of CASES) {
      await p.fill("#f-line", ""); await p.fill("#f-line", line); await p.waitForTimeout(80);
      const g = await p.evaluate(() => { const q = (x) => { const e = document.querySelector("#f-lineinfo " + x); return e ? e.textContent.trim() : ""; }; return { phone: document.getElementById("f-phone").value, name: document.getElementById("f-name").value, ok: q(".ok"), bad: q(".bad") }; });
      check(g.phone === phone && g.name === name && (bad ? bad.test(g.bad) : !g.bad), JSON.stringify(line) + " → " + JSON.stringify(g));
    }
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
