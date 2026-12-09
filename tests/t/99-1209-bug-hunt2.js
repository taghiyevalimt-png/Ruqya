// 09.12 (second bug hunt, owner: «ещё раз ищи ошибки… проверь прям каждую точку»):
// 1) «Bütün gün» measured the calendar only when its picture changed: a change of the screen's height alone (the
//    browser's bar folding, a split screen) left 09:00–18:00 in sight instead of the whole day;
// 2) the light motion (old phones) painted the chosen chip in the flat chip colour: «Hamısı N» white on white (Pearl),
//    navy on navy (Midnight);
// 3) with 5 specialists across on a 320 px phone the names under the columns were cut on the left («oğman»).
const L = require("../lib");
const { check } = L;
const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = async () => {
  const t = L.bakuToday();
  let s = await L.open(L.OWNER, { db: L.seed(), clock: t + "T05:30:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const ax = () => p.evaluate(() => { const c = document.getElementById("cal"), cr = c.getBoundingClientRect(), f = c.querySelector(".cal-foot").getBoundingClientRect(); const a = [...c.querySelectorAll(".axis span")].filter((e) => { const r = e.getBoundingClientRect(); return r.top >= cr.top - 1 && r.bottom <= f.top + 1; }).map((e) => e.textContent); return a[0] + "…" + a[a.length - 1]; });
    await p.setViewportSize({ width: 390, height: 700 }); await p.waitForTimeout(900);
    check(await ax() === "09:00…22:00", "a lower screen: the whole day again: " + await ax());
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  for (const look of ["sand", "night"]) {
    s = await L.open(L.OWNER, { db: L.seed(), clock: t + "T05:30:00Z", init: [(l) => { localStorage.setItem("ruqya.look", l); localStorage.setItem("ruqya.lite", "1"); }, look] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      const c = await p.evaluate(() => { const b = document.querySelector('#main .calf .chip[aria-pressed="true"]'); const st = getComputedStyle(b); return [st.backgroundColor, st.color, b.textContent.trim()]; });
      check(cr(c[0], c[1]) >= 4.5, look + " light motion: the chosen chip readable: " + JSON.stringify(c));
    } finally { await s.close(); }
  }
  const db = L.seed(); for (const n of ["Loğman", "Zeyd", "Rizvan"]) db.readers.push({ id: L.uuid(), name: n, archived: false, created_at: "2026-11-05T00:00:00Z", color: "", price: 0, share: 0 });
  s = await L.open(L.OWNER, { db, viewport: { width: 320, height: 640 }, init: [() => localStorage.setItem("ruqya.calcols", "5"), 0] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const f = await p.evaluate(() => [...document.querySelectorAll("#cal .cal-foot .fnp")].map((e) => { const r = e.getBoundingClientRect(), pr = e.parentNode.getBoundingClientRect(); return { t: e.textContent.trim(), cutL: r.left < pr.left - 1, whole: e.scrollWidth <= e.clientWidth + 1 }; }));
    check(f.length === 5 && f.every((x) => !x.cutL) && f.filter((x) => x.whole).length >= 3, "5 across on 320 px: the names whole or ending in «…», never cut on the left: " + JSON.stringify(f));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
