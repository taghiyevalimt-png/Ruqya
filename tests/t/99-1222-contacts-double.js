// 22.12: a double tap on «Telefon kontaktlarına əlavə et»: the list is handed to the phone once (Android answered the second question
// about permission at once with nothing — «denied», the list was dropped); another patient right after goes through.
const { open, check, AGENT, seed } = require("../lib");
module.exports = async () => {
  const s = await open(AGENT, { db: seed() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    const src = await p.evaluate(() => fetch(location.href).then((r) => r.text()));
    const f = src.slice(src.indexOf("var impT=0"), src.indexOf("var txt=vcfOf(rows)")) + "}";
    check(f.length > 100, "found the function");
    const calls = []; const run = new Function("NATIVE", "flash", "L", f + ";return importContacts")({ importContacts: (j) => calls.push(j) }, () => {}, (x) => x);
    run([["Leyla", "050"]]); run([["Leyla", "050"]]); run([["Orxan", "055"]]);
    check(calls.length === 2, "once for a double tap, and the next patient too: " + calls.join(" "));
  } finally { await s.close(); }
};
