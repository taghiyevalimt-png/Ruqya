// Owner 17.11: «Satış edildi» on a cancelled booking makes it a successful one in the app — own colour on the
// calendar (not black), counted as «Uğurlu» in statistics; pressing it again makes it
// cancelled again. The database keeps status cancel + follow 3 (access rules and the free slot unchanged).
// Owner 03.12: it no longer leaves «Ləğv olunanlar» — it stays there, in gold (.card.sold).
// Owner 19.12 18:26: «✅✅✅ satış edildi — ləğv olunanlar siyahısından sil, artıq ləğv sayılmır» — it LEAVES the list
// again (and counts as «Uğurlu»); un-pressing it (from the calendar) brings it back as a cancellation.
const { open, check, AGENT, seed, uuid, bakuToday, R1, goDay } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString();
  // a session that has ended: 08:00–08:30 Baku on a fixed Wednesday, the app's clock at 12:00 that day
  // (04.12: by the real clock the test chose «yesterday» before 09:00, and on a Friday night yesterday is in last
  // week — not on the statistics screen, so the test failed by the hour it ran at)
  const T0 = new Date("2026-12-02T12:00:00+04:00").getTime(), day = "2026-12-02";
  db.appts.push({ id: uuid(), reader_id: R1, date: day, time: "08:00", duration: 30, name: "Satış Pasiyent", phone: "050 444 55 66", price: 130, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 2, created_by: AGENT, created_at: now, updated_at: now });
  const s = await open(AGENT, { db, clock: T0 });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3300);
    const row = () => s.db.appts.find((a) => a.name === "Satış Pasiyent");
    const block = async () => { await p.click('#tabs [data-tab="day"]'); await goDay(p, day);   /* 24.11 (later): no week strip any more — ‹ › to the day */ await p.waitForTimeout(400);   /* T6-02: before 09:00 on a Monday «yesterday» is in last week's strip */   /* T6-02: before 09:00 on a Monday «yesterday» is in last week's strip */ return p.evaluate(() => { const e = [...document.querySelectorAll("#cal .ev")].find((x) => /Satış Pasiyent/.test(x.textContent)); return e ? { cls: e.className, bg: getComputedStyle(e).backgroundColor } : null; }); };
    const stats = async () => { await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="' + "today" + '"]').catch(() => {}); await p.waitForTimeout(400); return (await p.textContent("#main")).replace(/\s+/g, " "); };
    const inCancelled = async () => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(400); return /Satış Pasiyent/.test(await p.textContent("#plist")); };
    const goldIn = async () => (await p.locator("#plist .card.sold").count()) === 1 && /Satış Pasiyent/.test(await p.textContent("#plist .card.sold"));
    const b0 = await block(), st0 = await stats();
    check(!b0, "before: the cancelled booking is not in the calendar (09.12): " + JSON.stringify(b0));
    check(await inCancelled(), "before: in «Ləğv olunanlar»");
    // press «Satış edildi» in its card
    await p.click("#plist >> text=Satış Pasiyent"); await p.locator(".folbtns").waitFor();
    await p.click('[data-act="follow"][data-n="3"]'); await p.waitForTimeout(600);
    check(row().follow === 3 && row().status === "cancel", "database: follow 3, status still cancel: " + row().follow + " " + row().status);
    await p.click('[data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
    check(!(await inCancelled()) && !(await goldIn()), "after: out of «Ləğv olunanlar» (19.12)");
    const b1 = await block();
    check(b1 && !/\bcancel\b/.test(b1.cls) && b1.bg !== "rgb(0, 0, 0)", "after: own colour on the calendar: " + JSON.stringify(b1));
    const st1 = await stats();
    check(st1 !== st0, "after: statistics changed (counted as successful, not cancelled)");
    // the app opened again (data read from the database): still successful
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3300);
    check(!(await inCancelled()), "after reopening: still out of «Ləğv olunanlar»");
    const b2 = await block();
    check(b2 && !/\bcancel\b/.test(b2.cls), "after reopening: still in its own colour: " + JSON.stringify(b2));
    // the card still has the buttons: pressing «Satış edildi» again makes it cancelled again
    await block(); await p.click("#cal .ev >> text=Satış Pasiyent"); await p.locator(".folbtns").waitFor();
    await p.locator('[data-act="follow"][data-n="3"]').first().click(); await p.waitForTimeout(600);
    check(row().follow === 2, "pressed again: follow 2 (cancelled again): " + row().follow);
    await p.click('[data-act="close"]').catch(() => {});
    check((await inCancelled()) && (await p.locator("#plist .card.sold").count()) === 0, "pressed again: in «Ləğv olunanlar», not gold");
    check((await stats()) === st0, "pressed again: statistics as before");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
