// 28.12 (owner): a booking is not taken without a number that looks real («N», «678», «.», «0000» were written to hold a time).
//  1) the rule itself, on made-up numbers; 2) the form (az, ru): refused with words, taken with a real number, a reserve is
//  refused too, an old one with «K» becomes a booking only with a real number, an old booking with «N» can still be moved but gets no other fake number;
//  3) whatever the app takes, the server's looser rule takes too (random numbers).
const fs = require("fs"), path = require("path"), vm = require("vm");
const L = require("../lib"), { check } = L;
const src = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
function rule() {
  const box = {}; vm.createContext(box); let code = "";
  for (const n of ["digAscii", "tidy", "digits", "tidyPhone", "phoneParts", "phPcs", "firstPhone", "onePhone", "qCore", "phoneCore", "blkNums", "same7", "numReal", "noTail", "numMin", "phoneReal"]) {
    const i = src.search(new RegExp("^function " + n + "\\(", "m")); if (i < 0) { check(false, "no function " + n); return null; }
    let j = src.indexOf("{", i), d = 0, k = j, q = "", re = false;   // to the closing brace, strings and regexes skipped
    for (; k < src.length; k++) { const ch = src[k];
      if (q) { if (ch === "\\") k++; else if (ch === q) q = ""; continue; }
      if (re) { if (ch === "\\") k++; else if (ch === "[") re = 2; else if (ch === "]") re = 1; else if (ch === "/" && re === 1) re = 0; continue; }
      if (ch === '"' || ch === "'") q = ch; else if (ch === "/" && src[k + 1] === "*") k = src.indexOf("*/", k) + 1; else if (ch === "/" && /[(,=:!&|?]/.test(src[k - 1])) re = 1;
      else if (ch === "{") d++; else if (ch === "}" && !--d) break; }
    code += src.slice(i, k + 1) + "\n";
  }
  code += ["CC_LEN", "INVIS"].map((n) => (src.match(new RegExp("^var " + n + "=.*$", "m")) || [""])[0]).join("\n"); vm.runInContext(code, box); return box.phoneReal;
}
module.exports = async () => {
  const real = rule(); if (!real) return;
  const yes = ["050 234 56 78", "0502345678", "50 234 56 78", "+994 50 234 56 78", "994502345678", "+994 (0)50 234 56 78", "00994502345678", "010 234 56 78", "099 345 67 89", "060 234 56 78", "070 558 58 58", "077 110 35 61",
    "+7 912 345-67-89", "8 912 345 67 89", "+7 701 234 5678", "+90 532 234 56 78", "905322345678", "+1 (365) 555-0123", "+49 1512 3456789", "+380 67 234 56 78", "+995 593 22 33 44", "+352 621 123 456", "+45 20 12 34 56",
    "050 234 56 78 / 055 345 67 89", "050 234 56 78 055 345 67 89", "050 234 56 78 (yoldaşı)", "0502345678Şəhran", "2 uşaq 050 234 56 78", "+994 50 234 56 78. Yoldaşı +44 7700 900123", "055 / 050 234 56 78", "012 498 12 34", "٠٥٠ ٢٣٤ ٥٦ ٧٨"];
  const no = ["", "N", ".", "...", "_", "A", "Yol", "678", "8020", "0000", "000000000", "0000000000", "10:30", "5555", "123456789", "0123456789", "050 123 45 67", "050 000 00 00", "0555555555", "055 555 55 5", "050 234 56 7", "050 234 56 789", "051834111",
    "040 234 56 78", "56 116 98 96", "+994 50 234 56", "+994 998 84 14 02 15", "+994 000 00 00 00", "+7 912 345", "+7986666002", "+380 95 663 838", "+90 532 234 56", "775 497 7541", "11111111111", "+0000000000", "2 oğlan", "Gəzən", "9945023456"];
  yes.forEach((x) => check(real(x) === true, "a real number is refused: " + JSON.stringify(x)));
  no.forEach((x) => check(real(x) === false, "not a number, but taken: " + JSON.stringify(x)));
  // the server never refuses what the app takes
  let seed = 7, took = 0; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, pick = (a) => a[rnd(a.length)], dg = (n) => { let r = ""; while (r.length < n) r += rnd(10); return r; };
  const one = () => pick(["0", "", "+994", "994", "+994 0", "00994", "8 0", "+7", "8", "+90", "+1", "+49", "+380", "+", ""]) + pick(["", " "]) + pick(["50", "55", "10", "99", "12", "9", "5", dg(2)]) + pick(["", " "]) + dg(pick([5, 6, 7, 7, 7, 7, 8, 9]));
  for (let i = 0; i < 60000; i++) { const x = pick([() => one(), () => one() + pick([" / ", " ", ", ", " və ", "  "]) + one(), () => one() + " (" + rnd(30) + ")", () => 1 + rnd(19) + " uşaq " + one(), () => dg(3) + " / " + one()])();
    if (real(x)) { took++; if (!L.phoneRealSql(x)) { check(false, "the app takes it, the server refuses: " + JSON.stringify(x)); break; } } }
  check(took > 5000, "enough numbers were tried: " + took);

  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (const [lang, who] of [["az", L.AGENT], ["ru", L.OWNER]]) {
    const db = L.seed(), b = Object.assign({}, db.appts[0], { created_by: L.AGENT, status: "wait", duration: 60 }); db.appts.length = 0;
    const old = Object.assign({}, b, { id: L.uuid(), name: "Köhnə", phone: "N", date: day(4), time: "09:00" });
    const hold = Object.assign({}, b, { id: L.uuid(), name: "Rezervli", phone: "K", date: day(5), time: "09:00", status: "hold", hold_until: new Date(+new Date(t + "T06:00:00Z") + 2 * 864e5).toISOString() });
    db.appts.push(old, hold);
    const s = await L.open(who, { db, lang, clock: t + "T06:00:00Z" }), tag = lang + ": ";
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
      const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; }), save = async () => { await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500); };
      const says = lang === "az" ? /əsl nömrəyə oxşamır/ : /не похоже на настоящий номер/;
      const form = async (name, phone, d) => { await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", name); await p.fill("#f-phone", phone); await p.fill("#f-date", d); await p.fill("#f-time", "14:00"); };
      await form("Yeni Pasiyent", "N", day(3));
      for (const x of ["N", "678", ".", "0000", "050 234 56"]) { await p.fill("#f-phone", x); await save(); const e = await err(); check(says.test(e), tag + "«" + x + "» must be refused: " + e); }
      await save(); check(!s.db.appts.some((a) => a.name === "Yeni Pasiyent"), tag + "a second tap does not save it either");
      await p.fill("#f-phone", "050 234 56 78"); await save();
      check(s.db.appts.some((a) => a.name === "Yeni Pasiyent" && a.phone === "050 234 56 78"), tag + "a real number is saved: " + await err());
      // 17:51 (owner): a reserve needs a real number too
      await form("Rezerv Yeni", "N", day(7)); await p.check("#f-hold"); await save();
      check(says.test(await err()) && !/Rezerv|Резерв/.test(await err()) && !s.db.appts.some((a) => a.name === "Rezerv Yeni"), tag + "a reserve with «N» is refused: " + await err());
      await p.fill("#f-phone", "055 234 56 79"); await save();
      check(s.db.appts.some((a) => a.name === "Rezerv Yeni" && a.status === "hold"), tag + "a reserve with a real number is taken: " + await err());
      const card = async (d, name) => { await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c) c.click(); }); await p.click('#tabs [data-tab="patients"]').catch(() => {}); await p.waitForTimeout(300); };
      await card(); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
      await p.click('[data-act="hold-ok"][data-id="' + hold.id + '"]'); await p.waitForTimeout(500);
      check(s.db.appts.find((a) => a.id === hold.id).status === "hold", tag + "a reserve with «K» does not become a booking");
      check((lang === "az" ? /əsl nömrəsini yazın/ : /настоящий номер/).test(await p.textContent("body")), tag + "it says what to do");
      const edit = async (id) => { await p.locator('[data-act="view-appt"][data-id="' + id + '"]').first().click(); await p.waitForTimeout(400); await p.locator('#sheet [data-act="edit-appt"]').first().click(); await p.locator("#f-phone").waitFor(); };
      await edit(hold.id); await p.fill("#f-phone", "055 345 67 89"); await save();
      check(s.db.appts.find((a) => a.id === hold.id).phone === "055 345 67 89", tag + "the reserve gets its number: " + await err());
      await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c) c.click(); }); await p.waitForTimeout(300);
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
      await p.locator('[data-act="hold-ok"][data-id="' + hold.id + '"]').first().click(); await p.waitForTimeout(600);
      check(s.db.appts.find((a) => a.id === hold.id).status === "wait", tag + "then it becomes a booking");
      // an old booking with «N»
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      await p.click('[data-act="shift"][data-n="-1"]'); await p.waitForTimeout(700);   // the day before the reserve's
      await edit(old.id); await p.fill("#f-time", "11:00"); await save();
      check(s.db.appts.find((a) => a.id === old.id).time.slice(0, 5) === "11:00", tag + "an old booking with «N» can be moved: " + await err());
      await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c) c.click(); }); await p.waitForTimeout(300);
      await edit(old.id); await p.fill("#f-phone", "777"); await save();
      check(says.test(await err()) && s.db.appts.find((a) => a.id === old.id).phone === "N", tag + "but not given another fake number");
      check(!s.errors.length, tag + "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
module.exports.rule = rule;
