// 28.12 (check with eight helpers): the ways a number is really written — taken or not, and dialled / opened in WhatsApp as itself
// («+84 912 …» opened a Russian number, «+45 20 …» had no WhatsApp, «2 uşaq 050 …» dialled Egypt). Made-up numbers only.
const L = require("../lib"), { check } = L, real = require("./99-1228a-phone-real").rule;
module.exports = async () => {
  const f = real(), yes = ["050.234.56.78", "(050) 234-56-78", "tel:+994502345678", "+994 050 234 56 78", "8 050 234 56 78", "050 303 03 30", "070 558 58 58", "050 103 00 03", "050\u00a0234\u00a056\u00a078", "\u202a+994 50 234 56 78\u202c",
    "+7 (912) 345-67-89", "+7 701 234 56 78", "905322345678", "+995 593 22 33 44", "+380 67 234 56 78", "+98 912 234 56 78", "+998 90 234 56 78", "+971 50 234 5678", "+971 4 234 5678", "+972 52-234-5678", "+39 06 2345 6789", "+45 20 12 34 56", "+65 8123 4568", "+852 5123 4568", "+84 912 345 678", "+993 65 23 45 67", "+374 91 23 45 68"];
  const no = ["+7 999 123 45 67", "+90 555 123 45 67", "+98 912 234 56", "+993 65 23 45", "+996 700 23 45 6", "050 234 56 789", "+994 998 84 14 02 15", "12 uşaq", "050 123 45 67 / 055"];
  yes.forEach((x) => check(f(x) === true, "a real number is refused: " + x)); no.forEach((x) => check(f(x) === false, "taken, but no number: " + x));
  const db = L.seed(), t = L.bakuToday(3), base = Object.assign({}, db.appts[0], { status: "wait", date: t, duration: 30 }); db.appts.length = 0;
  const want = [["+84 912 345 678", "84912345678"], ["+852 5123 4568", "85251234568"], ["+45 20 12 34 56", "4520123456"], ["2 uşaq 050 234 56 78", "994502345678"], ["050 234 56 71 (2 uşaq)", "994502345671"], ["055 / 050 234 56 72", "994502345672"], ["Əli, 35 yaş: 050 234 56 73", "994502345673"], ["+49 (0)1512 3456789", "4915123456789"], ["050.234.56.74", "994502345674"]];
  want.forEach((w, i) => db.appts.push(Object.assign({}, base, { id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, time: String(9 + i).padStart(2, "0") + ":00", name: "Forma " + i, phone: w[0] })));
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800); await L.goDay(p, t); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(700);
    const ls = await p.$$eval('#main a[href^="tel:"],#main a[href*="wa.me"],#main a[href*="whatsapp"]', (l) => l.map((a) => { let c = a.closest(".card") || a.parentElement; return [c.textContent.match(/Forma \d+/)?.[0], a.getAttribute("href")]; }));
    want.forEach((w, i) => { const m = ls.filter((x) => x[0] === "Forma " + i).map((x) => x[1]), tel = m.find((h) => /^tel:/.test(h)) || "", wa = m.find((h) => !/^tel:/.test(h)) || "", dg = (h) => h.split("?")[0].replace(/\D/g, "").replace(/^0(?=\d{9}$)/, "994");
      check(dg(tel) === w[1], "«" + w[0] + "» dials " + tel + ", not " + w[1]); check(wa.includes(w[1]), "«" + w[0] + "» opens " + wa.slice(0, 60) + ", not " + w[1]); });
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
