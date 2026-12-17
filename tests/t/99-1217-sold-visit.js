// Owner 17.12 22:55: a «Satış edildi» row (status cancel + follow 3) COUNTS AS A PATIENT VISIT — in the VIP count,
// the patient's last visit, «Yeni pasiyent / Qayıdan» and «Qayıtmayanlar» (not seen for 90 days). Statistika's
// «Uğurlu» / «Ləğv» stay as they are (owner 17.11: a sold row is «Uğurlu» there; see 99-1123-stats-oracle.js).
// Before: VIP from the loaded bookings, «Yeni / Qayıdan» and «Qayıtmayanlar» left it out; the patient card showed it
// as a plain «Uğurlu» without its ✅✅✅.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = []; db.__noMarks = true;   // VIP only from what the app has loaded (vipMap)
  const add = (d, name, ph, o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: d, time: "10:00", duration: 60, name, phone: ph, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: d + "T05:00:00Z", updated_at: d + "T05:00:00Z" }, o || {}));
  const SOLD = { status: "cancel", follow: 3 };
  // VIP: 4 visits + 1 «Satış edildi» = 5, and a booking ahead to show the star on
  for (const d of ["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-08"]) add(d, "Vip Satış", "050 111 00 01");
  add("2026-12-09", "Vip Satış", "050 111 00 01", SOLD); add("2026-12-19", "Vip Satış", "050 111 00 01", { created_at: "2026-12-16T05:00:00Z" });
  // the last visit is the sold one
  add("2026-12-02", "Son Satış", "050 111 00 02"); add("2026-12-10", "Son Satış", "050 111 00 02", SOLD);
  add("2026-12-19", "Son Satış", "050 111 00 02", { time: "13:00", created_at: "2026-12-16T05:00:00Z" });
  // this week (Fri 11.12 – Thu 17.12): one returning and one new patient whose visit is a sold one, one ordinary new one
  add("2026-12-01", "Qayıdan Satış", "050 111 00 03"); add("2026-12-15", "Qayıdan Satış", "050 111 00 03", SOLD);
  add("2026-12-16", "Yeni Satış", "050 111 00 04", SOLD);
  add("2026-12-16", "Adi Pasiyent", "050 111 00 05", { time: "12:00" });
  add("2026-12-14", "Ləğv Biri", "050 111 00 06", { status: "cancel", follow: 1 });
  // «Qayıtmayanlar»: came 120 days ago, a sold visit 30 days ago → not lost; a sold row still ahead is no booking ahead
  add("2026-08-19", "Köhnə Satış", "050 111 00 07"); add("2026-11-17", "Köhnə Satış", "050 111 00 07", SOLD);
  add("2026-08-19", "Satış Gələcək", "050 111 00 08"); add("2026-12-22", "Satış Gələcək", "050 111 00 08", Object.assign({ created_at: "2026-12-16T05:00:00Z" }, SOLD));
  const s = await L.open(L.OWNER, { db, clock: "2026-12-17T08:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(2500);
    // VIP in the patients list and on the booking ahead
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
    const plist = (await p.textContent("#plist")).replace(/\s+/g, " ");
    check(/⭐VIP\s*Vip Satış/.test(plist), "VIP: 4 visits + 1 «Satış edildi» = 5 → ⭐VIP in the patients list");
    check(!/⭐VIP\s*Son Satış/.test(plist), "(no VIP with 2 visits)");
    // the patient card: the sold visit is a visit, its ✅✅✅ seen
    await p.click('#plist [data-act="patient"]:has-text("Qayıdan Satış")'); await p.waitForTimeout(700);
    const card = (await p.textContent("#sheet")).replace(/\s+/g, " ");
    check(/✅✅✅\s*Satış edildi/.test(card), "the card shows the sold visit with ✅✅✅ «Satış edildi»: " + card.slice(0, 300));
    check(!/Ləğv olunub|Отменено/.test(card), "the card shows no cancel for it");
    await p.click('[data-act="close"]').catch(() => {}); await p.waitForTimeout(500);
    // «Qayıtmayanlar»
    await p.click('[data-act="p-sec"][data-id="lost"]'); await p.waitForTimeout(1500);
    const lost = await p.$$eval("#plist .card .who b", (xs) => xs.map((x) => x.textContent.trim()));
    check(!lost.includes("Köhnə Satış"), "«Qayıtmayanlar»: a sold visit 30 days ago — he came: " + JSON.stringify(lost));
    check(lost.includes("Satış Gələcək"), "«Qayıtmayanlar»: a sold row still ahead is no booking ahead: " + JSON.stringify(lost));
    // the glance on the booking ahead: the last visit is the sold one, VIP star
    await L.goDay(p, "2026-12-19"); await p.waitForTimeout(600);
    await p.click('#cal .ev:has-text("Son Satış")'); await p.waitForTimeout(700);
    const gl = (await p.textContent("#sheet .pglance")).replace(/\s+/g, " ");
    check(/: 10 /.test(gl) && /2 seans/.test(gl), "glance: 2 sessions, the last on 10.12 (the sold one): " + gl);
    await p.click('[data-act="close"]').catch(() => {}); await p.waitForTimeout(400);
    await p.click('#cal .ev:has-text("Vip Satış")'); await p.waitForTimeout(700);
    check(/VIP/.test(await p.textContent("#sheet .pglance")), "glance of the VIP patient: ⭐ VIP");
    await p.click('[data-act="close"]').catch(() => {}); await p.waitForTimeout(400);
    // Statistika, this week: «Yeni / Qayıdan» count the sold visits; «Uğurlu» / «Ləğv» as before
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(1200);
    const nr = await p.evaluate(() => [...document.querySelectorAll("#main .newret b")].map((b) => b.textContent.trim()));
    check(nr[0] === "2" && nr[1] === "1", "this week: 2 new (one by a sold visit), 1 returning (by a sold visit): " + JSON.stringify(nr));
    const hd = await p.evaluate(() => [...document.querySelectorAll('[data-st^="big-"] thead tr.sub th')].map((x) => x.textContent.trim()));
    const tot = await p.evaluate(() => { const tr = document.querySelector('[data-st^="big-"] tfoot tr'); return tr ? [...tr.cells].map((c) => c.textContent.trim()) : []; });
    const col = (lab) => hd.indexOf(lab) + 1;
    check(tot[col("Uğurlu")] === "3" && tot[col("Ləğv")] === "1", "Statistika «Cəmi»: Uğurlu 3 (2 sold + 1, owner 17.11), Ləğv 1 — unchanged: " + [tot[col("Uğurlu")], tot[col("Ləğv")]]);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
