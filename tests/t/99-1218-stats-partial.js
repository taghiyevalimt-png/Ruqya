// 18.12 (round 4, statistics): an older week or month is read from the server only when someone goes back to it
// (‹). When that read fails (no internet, a busy server) the period showed the few bookings already on the phone as if
// they were its numbers — «Yazdı 1, Uğurlu 0» for a month with 6 — with nothing saying they are incomplete (the
// «could not load» toast is gone after a few seconds). Now the period says its numbers are not complete until its data is
// there; once loaded, the right numbers and no note.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const mk = (date, created, st) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date, time: "10:00", duration: 60, name: "P" + db.appts.length, phone: "050 300 00 " + (10 + db.appts.length), price: 0, share: 0, status: st || "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: created, updated_at: created });
  // October 2026 statistics month: 02.10 – 05.11; five sessions written and held in October, one held on 03.11 written then
  ["2026-10-05", "2026-10-08", "2026-10-14", "2026-10-20", "2026-10-27"].forEach((d) => mk(d, d + "T06:00:00Z"));
  mk("2026-11-03", "2026-11-03T06:00:00Z");
  const s = await L.open(L.OWNER, { db, clock: "2026-12-18T08:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    await L.goSec(p, "cmonth"); await p.waitForTimeout(300);
    s.ctl.offline = true;   // the older weeks cannot be read
    await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(300);
    await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(2500);
    const read = () => p.evaluate(() => ({ head: (document.querySelector("#main .sthead .label") || {}).textContent || "", tiles: [...document.querySelectorAll("#main .pertot > div > b")].map((b) => b.textContent),
      part: !!document.querySelector("#main .stpart"), text: document.getElementById("main").innerText }));
    const a = await read();
    check(/2 okt/i.test(a.head) || /okt/i.test(a.head), "(the October month is shown: " + a.head + ")");
    check(a.tiles[0] !== "6", "(the test needs the older weeks not loaded: " + a.tiles + ")");
    check(a.part && /natamam/.test(a.text), "a period whose data is not loaded says its numbers are incomplete: tiles " + a.tiles + " / " + a.text.slice(0, 300));
    s.ctl.offline = false;   // the app tries again by itself
    await p.waitForFunction(() => { const b = document.querySelector("#main .pertot > div > b"); return b && b.textContent === "6"; }, null, { timeout: 40000 });
    const b = await read();
    check(!b.part && !/natamam/.test(b.text), "loaded: the right numbers and no note: " + b.tiles);
    // the current periods never have the note
    await L.goSec(p, "cweek"); await p.waitForTimeout(400);
    check(!(await read()).part, "no note on «Bu həftə»");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
