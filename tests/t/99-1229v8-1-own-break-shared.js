// 29.12: an agent wrote «Namaz» for both specialists at once (or both wrote the same one): «Əli» could neither change nor
// delete his own — «only its own specialist may change it». His own row alone must change; the colleague's stays.
const L = require("../lib"), { check, R1, R2 } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(); db.appts = [];
  const mk = (rid, title) => ({ id: L.uuid(), title, start_time: "13:00", end_time: "14:00", reader_id: rid, days: null, date_from: t, date_to: t, skip: null, mday: null, created_at: t + "T00:00:00Z" });
  db.breaks = [mk(R1, "Namaz"), mk(R2, "Namaz"), Object.assign(mk(null, "Hamı"), { start_time: "16:00", end_time: "17:00" })];
  const s = await L.open(L.SPEC, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    // Ayarlar → Fasilələr → «Dəyiş» (the button did nothing)
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]');
    await p.locator('[data-act="brk-open"]:not([disabled])').first().click(); await p.click('#sheet [data-act="brk-edit-all"]'); await p.waitForTimeout(500);
    check(await p.locator("#b-end").count() === 1, "«Dəyiş» of his own break opens the form");
    await p.fill("#b-end", "14:30"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(900);
    const of = (r) => db.breaks.filter((b) => b.reader_id === r).map((b) => b.end_time.slice(0, 5)).join();
    check(of(R1) === "14:30" && of(R2) === "14:00", "only his own is changed: " + of(R1) + " / " + of(R2));
    // the calendar: the break opens with «Dəyiş» and «Sil»; the shared one still without
    db.breaks.find((b) => b.reader_id === R1).end_time = "14:00"; await p.reload(); await p.locator("#cal .brk").first().waitFor(); await p.waitForTimeout(1200);
    const open = async (x) => { await p.locator("#cal .brk", { hasText: x }).first().click(); await p.locator("#sheet h2").waitFor(); await p.waitForTimeout(400); return p.locator('#sheet [data-act="brk-del"]').count(); };
    check(await open("Hamı") === 0, "the break of the whole centre is not his to delete"); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500);
    check(await open("Namaz") === 1, "his own break can be deleted");
    await p.click('#sheet [data-act="brk-del"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="brk-del"]'); await p.waitForTimeout(900);
    check(of(R1) === "" && of(R2) === "14:00" && db.breaks.length === 2, "only his own is deleted: " + JSON.stringify(db.breaks.map((b) => [b.title, b.reader_id])));
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
