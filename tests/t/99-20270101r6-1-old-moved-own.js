// 01.01.2027: a cancelled booking older than the loaded weeks («Ləğv olunanlar») moved to a coming day was counted twice in «Pasiyentlər»:
// in the history and in the loaded weeks — «ləğv edib: 2» and a false 🚫. Moved here (1); moved on another phone, seen by the live line (2);
// moved on another phone while this one slept (3).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const now = "2027-02-10T08:00:00+00:00", at = "2026-11-10T08:00:00+00:00", db = L.seed(); Object.assign(db.appts[0], { date: "2027-02-10", created_at: now, updated_at: now });
  const mk = (n, i) => { const o = Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-11-1" + i, name: n, phone: "050 234 56 7" + i, status: "cancel", created_by: L.OWNER, created_at: at, updated_at: at }); db.appts.push(o); return o; };
  const A = mk("Birinci Köçən", 1), B = mk("İkinci Köçən", 2), C = mk("Üçüncü Köçən", 3);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page, bad = []; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500);
    const list = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400); await p.click('[data-act="p-sec"][data-id="all"]'); await p.waitForTimeout(1800); return (await p.innerText("#main")).replace(/\s+/g, " "); };
    const wrong = (t, n) => { const m = new RegExp("(🚫 ?)?" + n + "[^🚫]{0,60}?ləğv edib: (\\d)").exec(t); return !m || m[1] || m[2] !== "1" ? n + " → " + (m ? m[0] : "not in the list") : ""; };
    let t = await list(); check(!wrong(t, A.name) && !wrong(t, B.name) && !wrong(t, C.name), "one cancellation each at first: " + t.slice(-400));
    await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.locator('#main [data-id="' + A.id + '"]').first().waitFor({ timeout: 8000 }); await p.click('#main [data-id="' + A.id + '"]');
    await p.waitForTimeout(700); await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(400); await p.evaluate(() => { const f = document.getElementById("f-more"); if (f) f.hidden = false; });
    await p.fill("#f-date", "2027-02-15"); await p.fill("#f-time", "12:00"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(db.appts.find((x) => x.id === A.id).date === "2027-02-15", "moved on the server");
    s.ctl.rt("UPDATE", "appts", db.appts.find((x) => x.id === A.id), { id: A.id }); await p.waitForTimeout(700);
    let w = wrong(await list(), A.name); if (w) bad.push("(1) " + w);
    Object.assign(B, { date: "2027-02-16", updated_at: "2027-02-11T09:01:00+00:00" }); s.ctl.rt("UPDATE", "appts", B, { id: B.id }); await p.waitForTimeout(1500);
    w = wrong(await list(), B.name); if (w) bad.push("(2) " + w);
    const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    await hide(true); await p.clock.fastForward(120000); Object.assign(C, { date: "2027-02-17", updated_at: "2027-02-11T09:02:30+00:00" }); await hide(false); await p.waitForTimeout(3000);
    w = wrong(await list(), C.name); if (w) bad.push("(3) " + w);
    check(!bad.length, "counted twice: " + bad.join("; "));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
