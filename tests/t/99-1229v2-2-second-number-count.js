// 29.12: 1) «99 422 35 13 (2 uşaq)», «99 422 35 13 (2)», «99 172 16 16 2 uşaq»: «Zəng» and WhatsApp went to +7 99… — a stranger in Russia;
// 2) «050 … (055 …)», «050…-055…», «00994 50 234 56 04 055 …»: refused as «no real number», an old one dialled with 20 digits;
// 3) «99 422 35 13 (2 uşaq)» in the form: said at once, not after the window closed. Made-up numbers.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(3), db = L.seed(), base = Object.assign({}, db.appts[0], { status: "wait", date: t, duration: 30, created_by: L.OWNER }); db.appts.length = 0;
  const want = [["99 422 35 13 (2 uşaq)", "994994223513"], ["99 422 35 13 (2)", "994994223513"], ["99 172 16 16 2 uşaq", "994991721616"], ["99 422 35 13 2 uşaq", "994994223513"], ["050 234 56 71 (055 345 67 89)", "994502345671"], ["0502345672-0553456789", "994502345672"], ["00994 50 234 56 04 055 345 67 89", "994502345604"], ["+050 234 56 73", "994502345673"],
    ["+7 912 345 68 89 Əli", "79123456889"], ["991 721 61 68 Əli", "79917216168"], ["7 777 345 68 89 Əli", "77773456889"], ["+7 (9123456889)", "79123456889"], ["050-234-56-74", "994502345674"]];
  want.forEach((w, i) => db.appts.push(Object.assign({}, base, { id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, time: String(8 + i).padStart(2, "0") + ":00", name: "Forma " + i + ".", phone: w[0] })));
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800); await L.goDay(p, t); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(700);
    const ls = await p.$$eval('#main a[href^="tel:"],#main a[href*="wa.me"]', (l) => l.map((a) => [(a.closest(".card") || a.parentElement).textContent.match(/Forma \d+\./)?.[0], a.getAttribute("href")]));
    want.forEach((w, i) => { const m = ls.filter((x) => x[0] === "Forma " + i + ".").map((x) => x[1]), tel = m.find((h) => /^tel:/.test(h)) || "", wa = m.find((h) => !/^tel:/.test(h)) || "";
      check(/^tel:(\+[1-9]|0\d)\d+$/.test(tel) && tel.slice(4).replace("+", "").replace(/^0/, "994") === w[1], "«" + w[0] + "» dials " + tel + ", not " + w[1]); check(wa.split("?")[0] === "https://wa.me/" + w[1], "«" + w[0] + "» opens " + wa.slice(0, 50) + ", not " + w[1]); });
    const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; }), t2 = L.bakuToday(4);
    const fill = async (n, h, x) => { if (!(await p.locator("#f-phone").count())) { await p.click("#fab"); await p.locator("#f-phone").waitFor(); } await p.selectOption("#f-reader", L.R1); await p.fill("#f-date", t2); await p.fill("#f-time", h); await p.fill("#f-name", n); await p.fill("#f-phone", x); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700); };
    await fill("Sayla", "10:00", "99 422 35 13 (2 uşaq)");
    check(/0 ilə başlayan 10 rəqəm/.test(await err()), "«99 422 35 13 (2 uşaq)» is not refused in the form: " + JSON.stringify(await err())); check(!s.db.appts.some((a) => a.name === "Sayla"), "… and nothing is written");
    await fill("Sayla", "10:00", "099 422 35 18 (2 uşaq)"); check(s.db.appts.some((a) => a.name === "Sayla"), "with its 0 it is taken: " + await err());
    let h = 11; for (const x of ["050 234 56 81 (055 345 67 80)", "0502345682-0553456781", "00994 50 234 56 07 055 345 67 82"]) { const n = "İki " + h; h += 2; await fill(n, h + ":00", x); check(s.db.appts.some((a) => a.name === n && a.phone === x), "two numbers are refused: " + x + " — " + await err()); }
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
