// 28.12 (check, helper 2): «Bir sətirlə yaz»: «099 436 41 36» (code 099, the number begins with 4) was read as «0 994 …» and took in the
// digits after it («099 436 41 36 2» — refused); «99 436 41 36 90 dəq» lost the length; «2 fevral 2027 1 saat» — the year hid «1 saat».
const L = require("../lib"), { check } = L, Y = +L.bakuToday().slice(0, 4) + 1;
const CASES = [ // line, number, name, minutes, date, not understood
  ["Aysel 099 436 41 36 2 nəfər sabah 14:00", "099 436 41 36", null, null, null, /2/],
  ["Aysel 0994364136 25 sabah 14:00", "0994364136", "Aysel", null, null, /25/],
  ["Aysel 99 436 41 36 120 dəq sabah 14:00", "99 436 41 36", "Aysel", "120", null, null],
  ["Aysel 2 fevral " + Y + " 1 saat 14:00 99 755 91 80", "99 755 91 80", "Aysel", "60", Y + "-02-02", null],
  ["Aysel 050 234 56 78 14:00 2 fevral " + Y + " 2 saat", "050 234 56 78", "Aysel", "120", Y + "-02-02", null],
  ["Aysel 0994 50 234 56 78 sabah 14:00", "0994 50 234 56 78", "Aysel", null, null, null],
  ["Aysel 994502345678 sabah 14:00", "994502345678", "Aysel", null, null, null],
  ["Aysel 099 436 41 36 sabah 14:00", "099 436 41 36", "Aysel", null, null, null],
];
module.exports = async () => {
  const db = L.seed(); db.appts = []; const s = await L.open(L.AGENT, { db, clock: L.bakuToday() + "T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(10000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800); await p.click("#fab"); await p.locator("#f-line").waitFor();
    for (const [line, phone, name, dur, date, bad] of CASES) { await p.fill("#f-line", ""); await p.fill("#f-line", line); await p.waitForTimeout(80);
      const g = await p.evaluate(() => { const v = (i) => document.getElementById(i).value, b = document.querySelector("#f-lineinfo .bad"); return { phone: v("f-phone"), name: v("f-name"), dur: v("f-dur"), date: v("f-date"), time: v("f-time"), bad: b ? b.textContent : "" }; });
      check(g.phone === phone && g.time === "14:00" && (!name || g.name === name) && (!dur || g.dur === dur) && (!date || g.date === date) && (bad ? bad.test(g.bad) : !g.bad), JSON.stringify(line) + " → " + JSON.stringify(g)); }
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
