// 18.12 (round 5, review of round 3 = commit 3d3b581): regressions found in the new code of 17.12 night.
// 1) the patients list is kept between drawings (pSig): a full load replaced the bookings with the server's copy but
//    did not mark the data as changed — with the same number of rows (a name or status changed on another phone while
//    this one had no live line) «Pasiyentlər» kept showing the old copy;
// 2) back in the app (or the live line back) «what changed» counted only one of specialists / staff / breaks (the
//    three are counted in turn since 17.12): a break or a specialist added while the phone slept came up to 9 minutes
//    late; on return all three are counted again, as before 17.12;
// 3) search: a number typed from its beginning with 0 had, at its 9th digit («050 111 22 3»), no match at all (it was
//    read as a whole 9-digit number); the list emptied one digit before the end and came back at the last one.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), y = L.bakuToday(-1), past = new Date(Date.now() - 3 * 864e5).toISOString();
  const db = L.seed();
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: y, time: "10:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: past, updated_at: past }, o); db.appts.push(r); return r; };
  const old = mk({ name: "Köhnəad Pasiyent", phone: "050 333 44 55" });
  mk({ name: "Axtarış Bir", phone: "050 111 22 33" });
  mk({ name: "Axtarış İki", phone: "+994 55 777 88 99" });
  const s = await L.open(L.OWNER, { db, rt: true, clock: t + "T05:00:03Z" });
  try {
    const p = s.page; p.setDefaultTimeout(6000);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(800);
    const list = () => p.evaluate(() => (document.getElementById("plist") || document.getElementById("main")).innerText);
    check(/Köhnəad/.test(await list()), "the patient is in the list");
    // 1) changed on the server with no live message; a full load (back online) brings the new name
    old.name = "Təzəad Pasiyent";
    await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(1500);
    const l1 = await list();
    check(/Təzəad/.test(l1) && !/Köhnəad/.test(l1), "1) after a full load the patients list shows the server's copy: " + l1.replace(/\s+/g, " ").slice(0, 200));
    // 3) search while typing a number from its beginning
    const typed = ["050 111 22", "050 111 22 3", "050 111 22 33", "+994 55 777 88 9", "55 777 88 99", "0 55 777"];
    for (const q of typed) {
      await p.fill("#q", q).catch(async () => { await p.fill('input[type="search"]', q); }); await p.waitForTimeout(700);
      const lt = await list(), want = /^(0 )?(\+994 )?55/.test(q) ? /Axtarış İki/ : /Axtarış Bir/;
      check(want.test(lt), "3) search «" + q + "» finds the patient: " + lt.replace(/\s+/g, " ").slice(0, 160));
    }
    await p.fill("#q", "").catch(async () => { await p.fill('input[type="search"]', ""); }); await p.waitForTimeout(500);
    // 2) away for 30 s, back: all three small lists are counted
    await p.evaluate(() => { window.__hid = false; Object.defineProperty(document, "hidden", { configurable: true, get: () => !!window.__hid }); });
    await p.evaluate(() => { window.__hid = true; document.dispatchEvent(new Event("visibilitychange")); });
    const now = await p.evaluate(() => Date.now());
    await p.clock.setSystemTime(now + 30000);
    s.ctl.log.length = 0;
    await p.evaluate(() => { window.__hid = false; document.dispatchEvent(new Event("visibilitychange")); });
    await p.waitForTimeout(1500);
    const heads = s.ctl.log.filter((l) => /^(HEAD|GET) \/rest\/v1\/(readers|staff|breaks)/.test(l))   /* 18.12 (c5): read whole now (smallDiff) or counted */.map((l) => l.split(/[ ?]/)[1].split("/").pop());
    check(["readers", "staff", "breaks"].every((x) => heads.includes(x)), "2) back in the app: specialists, staff and breaks are all counted: " + heads.join(",") + " | " + s.ctl.log.join(" | ").slice(0, 400));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
