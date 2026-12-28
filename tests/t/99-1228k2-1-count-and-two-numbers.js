// 28.12 (check, helper 2): a count after a whole number, and two numbers with one space between.
//  «050 234 56 78 / 055 345 67 89 (2)», «+994 (0)50 234 56 78 (2)», «+49 1512 3456789 (2)»: the black list took the last nine digits with
//  the «2» — a stranger was blocked, the patient was not; «+49 … (2)» was dialled with the 2. «+994 50 203 04 05 055 345 67 89»: cut after
//  «+994 50 203 04» — refused as «not a real number», «Zəng» dialled it cut, the black list got a stranger. A Danish number after a word had no
//  WhatsApp; «84912345678» did not find «+84 912 345 678». Made-up numbers only.
const B = require("../blk"), { L } = B, { check } = L;
const N = [ // field, dialled, black-list keys
  ["050 234 56 78 / 055 345 67 89 (2)", "0502345678", "502345678,553456789"],
  ["+994 (0)50 234 56 71 (2)", "+994502345671", "502345671"],
  ["+49 1512 3456789 (2)", "+4915123456789", "123456789"],
  ["+44 7700 900123 (2 uşaq)", "+447700900123", "700900123"],
  ["050 234 56 72 2 uşaq", "0502345672", "502345672"],
  ["+994 50 203 04 05 055 345 67 81", "+994502030405", "502030405,553456781"],
  ["055 345 67 82 +994 50 203 04 06", "0553456782", "553456782,502030406"],
  ["099 402 10 08 +90 532 053 64 11", "0994021008", "994021008,320536411"],
  ["050 234 56 73", "0502345673", "502345673"], ["+994 50 234 56 74 anası", "+994502345674", "502345674"], ["0502345675 (yoldaşı)", "0502345675", "502345675"],
  ["(ana) +45 20 12 34 56", "+4520123456", "520123456"],
];
module.exports = async () => {
  N.forEach((x) => check(L.phoneRealSql(x[0]) === true, "the server refuses «" + x[0] + "»"));
  const db = L.seed(); db.appts = N.map((x, i) => B.ap({ phone: x[0], name: "Forma" + String.fromCharCode(65 + i), time: (9 + i) + ":00", duration: 30, date: L.bakuToday(2) }));
  const s = await B.start(L.OWNER, db), p = s.page;
  try {
    for (let i = 0; i < N.length; i++) { const x = N[i], n0 = db.blocked_phones.length;
      await B.card(p, "Forma" + String.fromCharCode(65 + i));
      const h = await p.$$eval('#sheet a[href^="tel:"],#sheet a[href*="wa.me"]', (l) => l.map((a) => a.getAttribute("href").split("?")[0]));
      check(h.includes("tel:" + x[1]), "«" + x[0] + "» dials " + h.join(" ")); check(h.includes("https://wa.me/" + x[1].replace(/^0/, "994").replace("+", "")), "«" + x[0] + "» opens " + h.join(" "));
      await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(400); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(800);
      const k = db.blocked_phones.map((b) => b.k); check(x[2].split(",").every((q) => k.includes(q)) && k.length - n0 === x[2].split(",").length, "«" + x[0] + "» blocked as " + k.slice(-2).join()); await B.shut(p); }
    await B.form(p); const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Yeni Iki"); await p.fill("#f-phone", "+994 50 303 04 05 055 445 67 89"); await p.fill("#f-date", L.bakuToday(4)); await p.fill("#f-time", "14:00");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
    check(s.db.appts.some((a) => a.name === "Yeni Iki"), "two real numbers with one space are refused: " + await err());
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
  const d2 = L.seed(); d2.appts = [B.ap({ phone: "+84 912 345 678", name: "Vyetnam" }), B.ap({ phone: "050 234 56 78", name: "Bakı", time: "14:00" })];
  const s2 = await B.start(L.OWNER, d2), q = s2.page;
  try { await B.sec(q, "all");
    for (const t of ["84912345678", "+84 912 345 678"]) { await q.fill("#q", t); await q.waitForTimeout(700);
      const l = await q.$$eval("#plist .card,#plist [data-act='patient']", (e) => e.map((x) => x.textContent).join(" ")); check(/Vyetnam/.test(l) && !/Bakı/.test(l), "search «" + t + "»: " + l.slice(0, 120)); }
  } finally { await s2.close(); }
};
