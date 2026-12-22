// 22.12: the Russian notes of «Отменённые» named «Cəmi», «Ləğv»… — words that are not on the Russian screen.
const { open, check, OWNER, SPEC, AGENT, R1, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed();
  const row = (by, name) => db.appts.push({ id: uuid(), reader_id: R1, date: "2026-12-20", time: by === SPEC ? "12:00" : "15:00", duration: 90, name, phone: "050 111 22 33", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: by, created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T08:00:00Z" });
  row(AGENT, "A"); row(SPEC, "B");
  const s = await open(OWNER, { db, lang: "ru", clock: "2026-12-22T10:00:00Z" });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(800);
    const t = await p.evaluate(() => document.querySelector("#main").innerText);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
    const u = await p.evaluate(() => [...document.querySelectorAll("#main .pertot span")].map((x) => x.textContent).join(", ") + " || " + document.querySelector("#main .stwhy").innerText);
    const az = (t.match(/«(Cəmi|Ləğv|Yazdı|Uğurlu|Satış edildi)»/g) || []);
    check(!az.length, "Azerbaijani names in the Russian screen: " + az.join(" "));
  } finally { await s.close(); }
};
