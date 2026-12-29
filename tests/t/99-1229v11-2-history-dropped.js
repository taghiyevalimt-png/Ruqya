// 29.12: the two-year history answered after a reload that began later had finished: the answer was thrown away and nobody asked
// again — «Köhnə pasiyentlər yüklənir…» stayed and old patients were missing until some other change drew the screen.
const { open, check, OWNER, seed, uuid, bakuToday, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(), d = bakuToday(-100);
  db.appts.push({ id: uuid(), reader_id: R1, date: d, time: "10:00", duration: 60, name: "Köhnə Pasiyent", phone: "050 222 33 44", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: d + "T06:00:00Z", updated_at: d + "T06:00:00Z" });
  const s = await open(OWNER, { db, rt: true });
  try {
    const p = s.page; let n = 0;
    await p.route("**/rpc/ruqya_hist_patients_page*", async (r) => { if (r.request().method() === "POST" && !n++) await new Promise((x) => setTimeout(x, 6000)); await r.fallback(); });
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(5500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1000);
    check(n === 1, "the history is being read (slow line): " + n);
    // a colleague's change that reloads the whole copy meanwhile
    s.ctl.rt("UPDATE", "staff", db.staff[1], db.staff[1]);
    await p.waitForTimeout(8500);
    const t = await p.evaluate(() => document.querySelector("#main").textContent);
    check(/Köhnə Pasiyent/.test(t), "the old patient is listed after the slow answer (asked " + n + " times): " + t.slice(0, 200));
    check(!/yüklənir/.test(t), "no «yüklənir» left");
  } finally { await s.close(); }
};
