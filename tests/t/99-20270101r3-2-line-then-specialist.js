// 01.01.2027: «… hicama 1 saat» typed in the line, then the specialist picked by hand: his usual service and length silently took the place of the typed
// ones, while the line above still said «✓ Hicama · 1 saat». The same in a form reopened with «Geri aç» (the service picked by hand). And the free times
// of the specialist before stayed on the screen after another one was typed: a tap put the first one back.
const L = require("../lib"); let bad = []; const check = (c, m) => { if (!c) bad.push(m); };
module.exports = async () => {
  bad = []; const db = L.seed(); db.appts = [];
  db.app_settings = [{ id: "presets", value: { svc: { Masaj: [60], Hicama: [45], Ruqya: [90] }, reader: { [L.R2]: [120] }, rsvc: { [L.R1]: "Masaj" } } }];
  const s = await L.open(L.AGENT, { db });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const F = () => p.evaluate(() => [document.querySelector('input[name="f-service"]:checked').value, document.getElementById("f-dur").value].join(" "));
    const js = (sel) => p.evaluate((q) => document.querySelector(q).click(), sel), W = (n) => p.waitForTimeout(n), line = (t) => p.fill("#f-line", t), T = "Aysel 050 234 56 78 sabah 14:00 ";
    await js("#fab"); await p.locator("#f-line").waitFor(); await W(500);
    await line(T + "hicama"); await p.selectOption("#f-reader", L.R1); check(await F() === "Hicama 45", "the typed service stays: " + await F());
    await line(T + "1 saat"); await p.selectOption("#f-reader", L.R2); check(await F() === "Ruqya 60", "the typed length stays: " + await F());
    await line(T); await p.selectOption("#f-reader", L.R1); check(await F() === "Masaj 60", "nothing typed: the usual service comes as before: " + await F());
    await p.selectOption("#f-reader", L.R2); check(await F() === "Ruqya 120", "nothing typed: the usual length comes as before: " + await F());
    await js('#sheet [data-act="free-find"]'); await line(T + "Əli"); const fr = await p.locator('#f-free [data-act="free-pick"]').first().getAttribute("data-r"); check(fr === L.R1, "the free times are of the specialist typed now");
    // put aside and opened again
    await line(""); await p.fill("#f-name", "Aysel"); await p.evaluate(() => document.querySelector('input[name="f-service"][value="Kombo"]').click()); await js('#sheet [data-act="close"]'); await W(900);
    await js('[data-act="draft-open"]'); await p.locator("#f-line").waitFor(); await W(500); await p.selectOption("#f-reader", L.R2); await p.selectOption("#f-reader", L.R1);
    check((await F()).split(" ")[0] === "Kombo", "«Geri aç»: the service picked by hand stays: " + await F());
    L.check(!bad.length, bad.join(" || ")); L.check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
