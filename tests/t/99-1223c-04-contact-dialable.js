// «Telefon kontaktlarına əlavə et»: the call button dials «994501112233», «+994 (0)50 …» and «50 111 22 33» rightly since
// 22.12 (telNum), but the contact kept the number as it was typed: a contact that cannot be called and that WhatsApp does not find.
const fs = require("fs"), L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), t = db.appts[0], N = [["Aa", "994501112231", "+994501112231"], ["Bb", "+994 (0)50 111 22 32", "+994501112232"], ["Cc", "50 111 22 33", "0501112233"], ["Dd", "050 111 22 34 (yoldaşı)", "0501112234"], ["Ee", "050 111 22 35", "0501112235"], ["Ff", "+7 912 345 67 89", "+79123456789"]];
  db.appts = N.map((x, i) => Object.assign({}, t, { id: L.uuid(), name: x[0] + " Pasiyent", phone: x[1], time: 10 + i + ":00", duration: 60 }));
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
    await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(700);
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('[data-act="contacts-all"]')]);
    const cards = fs.readFileSync(await dl.path(), "utf8").split("END:VCARD"), bad = [];
    N.forEach((x) => { const c = cards.find((k) => k.includes("FN:" + x[0])), tel = c && /TEL[^:]*:(.*)\r/.exec(c)[1]; if (!tel || tel.replace(/[\s()-]/g, "") !== x[2] || /[a-zə]/i.test(tel)) bad.push("«" + x[1] + "» → TEL " + tel + " (want " + x[2] + ")"); });
    check(cards.length === N.length + 1, "one card per patient");
    check(!bad.length, bad.join("; "));
    check(/TEL[^\r]*:050 111 22 35\r/.test(cards.join("")), "an ordinary number stays as written");
  } finally { await s.close(); }
};
