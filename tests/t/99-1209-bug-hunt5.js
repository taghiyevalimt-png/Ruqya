// 09.12 23:20 (owner: «ещё раз ищи ошибки… стабильность, плавность, скорость»): «Bir sətirlə yaz» in Russian.
// - a specialist typed in Russian letters («Али», «Логман») was not found and went into the patient's name;
// - «в пятницу» left «в» in the name;
// - a service named in the line and taken out again stayed chosen (number, day, time, specialist already went back).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), add = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const db = L.seed(); db.appts = [];
  const s = await L.open(L.OWNER, { db, lang: "ru", clock: t + "T05:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    const v = () => p.evaluate(() => ["f-name", "f-phone", "f-date", "f-time", "f-reader"].map((id) => document.getElementById(id).value).concat([(document.querySelector('input[name="f-service"]:checked') || {}).value]));
    await p.fill("#f-line", "Айсель 050 111 22 33 завтра в 14 Али"); await p.waitForTimeout(200);
    let r = await v();
    check(r[0] === "Айсель" && r[2] === add(1) && r[3] === "14:00" && r[4] === L.R1, "«Али» is Əli, not part of the name: " + JSON.stringify(r));
    await p.fill("#f-line", "Лейла 055 444 22 11 в пятницу 16:30 хиджама Илкин"); await p.waitForTimeout(200);
    r = await v();
    check(r[0] === "Лейла" && r[3] === "16:30" && r[4] === L.R2 && r[5] === "Hicama", "«в пятницу»: no «в» in the name; «Илкин» is İlkin; хиджама chosen: " + JSON.stringify(r));
    await p.fill("#f-line", "Лейла 055 444 22 11 16:30"); await p.waitForTimeout(200);
    r = await v();
    check(r[5] === "Ruqya" && r[4] === "", "taken out of the line: the service and the specialist go back: " + JSON.stringify(r));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
