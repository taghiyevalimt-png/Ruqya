// 18.12 (4): in Russian the new-booking switch read «Записей | Перерыв» — the key «Qəbul» is translated as a count
// («Записей», the statistics column). The switch now says «Запись | Перерыв».
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), lang: "ru", clock: "2026-12-17T09:00:00Z", viewport: { width: 360, height: 640 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1200);
    await p.click("#fab"); await p.locator("#sheet .kindsw").waitFor({ timeout: 5000 });
    const t = (await p.textContent("#sheet .kindsw")).replace(/\s+/g, " ").trim();
    check(/Запись/.test(t) && !/Записей/.test(t), "the switch says «Запись»: " + t);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
