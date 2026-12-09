// Owner 18.11 (list view «Siyahı»): the specialists' names over the list were too bulky — one small row, «Hamısı» always
// first (pressed when everyone is shown), the names never move when one is tapped.
// 09.12 (owner, screenshot with red lines: «эти части… убери или сделай максимально меньше, чтобы календарь был
// большим»): the row at the bottom is gone — the same chips stand in the row of filters above the list (after
// «Axtar», «Hamısı N», the status filters), so the list has the whole screen below. The rules of 18.11 stay.
const { open, check, OWNER, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed();
  for (const n of ["Logman", "Zeyd", "Rizvan", "Ruhanə", "Aqşin", "Təranə", "Dr. Günel", "Psixoloq", "İlkin 2"]) db.readers.push({ id: uuid(), name: n, price: 0, share: 0, archived: false, color: null, created_at: "2026-11-05T00:00:00Z" });
  const s = await open(OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3300);
    await p.click('#tabs [data-tab="day"]'); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400);
    const geo = () => p.evaluate(() => { const row = document.querySelector("#main .calf");
      const btn = [...row.querySelectorAll(".chip.spall,.chip.sp")].map((b) => ({ t: b.textContent.trim(), on: b.getAttribute("aria-pressed"), x: Math.round(b.getBoundingClientRect().left + row.scrollLeft), h: Math.round(b.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(b).fontSize) }));
      return { bar: !document.getElementById("spbar").hidden, btn, wraps: row.scrollHeight > row.clientHeight + 2 }; });
    const g0 = await geo();
    check(!g0.bar, "no row of specialists at the bottom any more");
    check(!g0.wraps && g0.btn.every((b) => b.h >= 44), "one row of chips, 44 px tall for the finger: " + g0.btn.map((b) => b.h).join(","));
    check(g0.btn.every((b) => b.fs >= 14 && b.fs <= 15), "letters 14 px: " + g0.btn.map((b) => b.fs).join(","));
    check(g0.btn[0].t === "Hamısı" && g0.btn[0].on === "true", "«Hamısı» first and pressed while everyone is shown: " + JSON.stringify(g0.btn[0]));
    check(g0.btn.length === 12, "Hamısı + 11 specialists: " + g0.btn.length);
    await p.evaluate(() => [...document.querySelectorAll("#main .calf .chip.sp")].find((b) => b.textContent.trim() === "Logman").click()); await p.waitForTimeout(400);
    const g1 = await geo();
    check(g1.btn[0].t === "Hamısı" && g1.btn[0].on === "false", "«Hamısı» stays (not pressed) after choosing one");
    check(JSON.stringify(g1.btn.map((b) => b.t)) === JSON.stringify(g0.btn.map((b) => b.t)), "no name moved: " + JSON.stringify(g1.btn.map((b) => b.t)));
    check(g1.btn.find((b) => b.t === "Logman").on === "true", "Logman is shown as chosen");
    await p.evaluate(() => document.querySelector("#main .calf .chip.spall").click()); await p.waitForTimeout(400);
    const g2 = await geo();
    check(g2.btn[0].on === "true" && g2.btn.filter((b) => b.on === "true").length === 1, "«Hamısı» again shows everyone");
    await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(400);
    check(await p.evaluate(() => document.getElementById("spbar").hidden && !document.querySelector("#main .calf .chip.sp")), "the calendar with everyone shown: no specialists' chips (the names are under the columns)");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
