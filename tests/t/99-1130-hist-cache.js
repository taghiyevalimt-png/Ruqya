// 30.11 (future errors: traffic and database load): the patients' two-year history (visits older than the loaded weeks,
// ruqya_hist_patients_page) was read again on every start of the app that showed Pasiyentlər / Statistika — 127 reads
// on 30.11, each with every patient of two years (≈600 now, ≈14 000 in two years). It is kept on the phone for the
// day now: the next start the same day reads nothing; a new day, a sign-out (the copy is removed), a merge or a
// change of an old booking read it again.
const { open, check, OWNER, seed, uuid, bakuToday, R1, tokenKey } = require("../lib");
module.exports = async () => {
  const db = seed();
  for (let i = 0; i < 40; i++) db.appts.push({ id: uuid(), reader_id: R1, date: bakuToday(-100 - i), time: "10:00", duration: 60, name: "Köhnə " + i, phone: "050 222 33 " + String(10 + i), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: bakuToday(-100 - i) + "T06:00:00Z", updated_at: bakuToday(-100 - i) + "T06:00:00Z" });
  const s = await open(OWNER, { db, clock: Date.now() });
  try {
    const p = s.page;
    const reads = () => (s.ctl.rpc || []).filter((f) => /^ruqya_hist_patients/.test(f)).length;
    const pats = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200); return p.evaluate(() => document.querySelectorAll("#plist .prow").length); };
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const n1 = await pats(), r1 = reads();
    check(n1 >= 40 && r1 === 1, "first start: the history read once, old patients listed: " + n1 + " / reads " + r1);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const n2 = await pats();
    check(reads() === r1 && n2 === n1, "the next start the same day: not read again, the same patients: " + n2 + " / reads " + reads());
    // an old booking changed elsewhere (realtime) → read again at the next start
    // a new day → read again
    await p.clock.fastForward(24 * 3600e3); await p.waitForTimeout(300);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await pats();
    check(reads() === r1 + 1, "a new day: read again: " + reads());
    // sign-out removes the kept history (names of patients) from the phone
    const has = () => p.evaluate(() => !!localStorage.getItem("ruqya.hist.v1"));
    check(await has(), "kept on the phone while signed in");
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = document.querySelector('[data-act="set-sec"][data-id="acc"]'); if (b) b.click(); }); await p.waitForTimeout(300);
    await p.click('[data-act="logout"]'); await p.waitForSelector("#l-mail", { timeout: 10000 }); await p.waitForTimeout(300);
    check(!(await has()), "removed at sign-out");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
