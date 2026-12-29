// 29.12: an agent made a specialist kept, until the next day, the two-year history of EVERY patient of the centre (names and
// numbers in «Pasiyentlər»): it was read with the former rights and kept in memory and on the phone. And the other way round.
const { open, check, OWNER, AGENT, seed, uuid, bakuToday, R1, R2 } = require("../lib");
const row = (rid, n, i) => ({ id: uuid(), reader_id: rid, date: bakuToday(-100 - i), time: "10:00", duration: 60, name: n, phone: "050 222 33 " + (10 + i), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: bakuToday(-100 - i) + "T06:00:00Z", updated_at: bakuToday(-100 - i) + "T06:00:00Z" });
module.exports = async () => {
  const db = seed(), nm = db.readers.find((r) => r.id === R1).name;
  db.appts.push(row(R1, "Özününkü Köhnə", 1), row(R2, "Başqasının Köhnə", 2));
  const s = await open(AGENT, { db, rt: true });
  try {
    const p = s.page, me = db.staff.find((x) => x.id === AGENT);
    const up = async () => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800); };
    const pats = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500); return p.evaluate(() => document.querySelector("#plist").textContent); };
    const role = (r, n) => { const o = { ...me }; me.role = r; me.name = n; return o; };
    await up();
    let t = await pats(); check(/Başqasının Köhnə/.test(t) && /Özününkü Köhnə/.test(t), "an agent sees everybody's old patients");
    // the role is changed while the app is open
    let o = role("specialist", nm); s.ctl.rt("UPDATE", "staff", me, o); await p.waitForTimeout(3000);
    t = await pats(); check(!/Başqasının Köhnə/.test(t), "now a specialist: another specialist's old patient is gone from the screen");
    check(/Özününkü Köhnə/.test(t), "his own column's old patient is there");
    check(!/Başqasının/.test(await p.evaluate(() => localStorage.getItem("ruqya.hist.v1") || "")), "and from the phone");
    // back to an agent: the whole history again, not his column's
    o = role("agent", "Nurlana"); s.ctl.rt("UPDATE", "staff", me, o); await p.waitForTimeout(3000);
    t = await pats(); check(/Başqasının Köhnə/.test(t), "an agent again: everybody's old patients");
    // changed while the app was closed, the same day; the main copy was dropped (full storage), the history kept
    role("specialist", nm); await p.evaluate(() => localStorage.removeItem("ruqya.cache.v1"));
    await p.addInitScript(() => { if (!sessionStorage.getItem("cl")) { sessionStorage.setItem("cl", "1"); localStorage.removeItem("ruqya.cache.v1"); } });
    await p.reload(); await up();
    t = await pats(); check(!/Başqasının Köhnə/.test(t) && /Özününkü Köhnə/.test(t), "changed while closed: only his own at the next start");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
