// 03.12 (second pass): the older cancelled bookings of «Ləğv olunanlar» (read separately since 03.12) must go from the
// list when deleted — here (with «Geri al» bringing it back) and on another phone (live DELETE). Before, a deleted
// older booking stayed in the list up to 10 minutes and could be opened again.
// Also: the two-year patient links (filter) belong to one account — signing in as another drops them.
const { open, check, seed, uuid, bakuToday, OWNER, AGENT, R1 } = require("../lib");
const now = new Date().toISOString();
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(-100), time: "10:00", duration: 90, name: "", phone: "050 100 00 01", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: now, updated_at: now }, o);
module.exports = async () => {
  const db = seed();
  const a1 = ap({ name: "Silinən Köhnə" }), a2 = ap({ name: "Uzaqda Silinən", phone: "050 100 00 02", time: "12:00" });
  db.appts.push(a1, a2, ap({ name: "Qalan Köhnə", phone: "050 100 00 03", time: "14:00" }));
  const s = await open(OWNER, { db, rt: true });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1500);
    let t = await p.textContent("#plist");
    check(/Silinən Köhnə/.test(t) && /Uzaqda Silinən/.test(t) && /Qalan Köhnə/.test(t), "three older cancelled: " + t.slice(0, 200));
    // delete here: gone at once; «Geri al» brings it back; deleted for good after the undo time
    await p.click("#plist >> text=Silinən Köhnə"); await p.waitForSelector('#sheet [data-act="del-appt"]');
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(500);
    check(!/Silinən Köhnə/.test(await p.textContent("#plist")), "deleted here: gone from the list at once");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500);
    check(/Silinən Köhnə/.test(await p.textContent("#plist")), "«Geri al»: back in the list");
    await p.click("#plist >> text=Silinən Köhnə"); await p.waitForSelector('#sheet [data-act="del-appt"]');
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(6500);
    check(!s.db.appts.some((x) => x.id === a1.id), "deleted in the database");
    check(!/Silinən Köhnə/.test(await p.textContent("#plist")), "and still not in the list");
    // deleted on another phone: the live DELETE takes it away
    s.db.appts = s.db.appts.filter((x) => x.id !== a2.id);
    await s.ctl.rt("DELETE", "appts", null, { id: a2.id }); await p.waitForTimeout(1500);
    t = await p.textContent("#plist");
    check(!/Uzaqda Silinən/.test(t) && /Qalan Köhnə/.test(t), "deleted elsewhere: gone; the other stays: " + t.slice(0, 200));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
