// 17.12 (3) (traffic): «what changed» (poll) with the live line down. It asked every minute for all bookings changed in
// the 90 s before the newest one seen — after a burst of edits the same rows were sent again each minute until
// something else changed — and counted specialists, staff and breaks every time (5 requests a minute, 300 an hour).
// Now the 90 s look-back stays only while the newest change is less than 90 s old here (a write begun earlier may
// still arrive), then only newer rows are asked for; the small lists are counted one per check in turn.
// No change may be lost: a late write inside the 90 s, a row with the same timestamp, an update, an insert and a delete.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), iso = (ms) => new Date(ms).toISOString(), past = iso(Date.now() - 864e5);
  const db = L.seed();
  db.breaks = [{ id: L.uuid(), reader_id: null, title: "Nahar", start_time: "13:00", end_time: "13:30", days: null, date_from: null, date_to: null, skip: [] }];
  const mk = (time, name, rd) => { const r = { id: L.uuid(), reader_id: rd || L.R1, date: t, time, duration: 60, name, phone: "050 333 44 " + time.slice(0, 2), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: past, updated_at: past }; db.appts.push(r); return r; };
  const A = mk("11:00", "Alfa Sifir"), B = mk("12:00", "Beta Sifir", L.R2), C = mk("15:00", "Ceyran Sifir"), D = mk("16:00", "Delta Sifir", L.R2), E = mk("17:00", "Eldar Silinen");
  // the page's clock at 13:00 Baku of the bookings' day: the test runs ~40 page minutes and must not cross Baku midnight
  // (run at 23:45 the calendar turned to the next day and the bookings of «today» left the screen)
  const s = await L.open(L.OWNER, { db, clock: t + "T09:00:00Z" });   // no live line: every WebSocket is closed
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const body = () => p.textContent("body"),
      // under CPU load the answer of a check can come late: wait for it (real time; the page clock stands, no new check starts)
      until = async (re, want) => { for (let i = 0; i < 40; i++) { if (re.test(await body()) === want) return true; await p.waitForTimeout(250); } return false; },
      min = async (n) => { for (let i = 0; i < n; i++) { await p.clock.runFor(60000); await p.waitForTimeout(350); } };
    check(await until(/Eldar Silinen/, true), "the seeded bookings are on today's calendar");
    const X = Date.now() + 10 * 60000;   // the server's time of the newest change (later than anything seeded)
    // 1) an update
    A.name = "Alfa Bir"; A.updated_at = iso(X);
    await min(1); check(await until(/Alfa Bir/, true), "an update shows within a minute");
    // 2) a write begun 20 s before the newest one seen, visible only now (late commit): inside the look-back
    B.name = "Beta Gec"; B.updated_at = iso(X - 20000);
    await min(1); check(await until(/Beta Gec/, true), "a late write (20 s older than the newest seen) is not missed");
    // 3) another row with exactly the same timestamp as the newest one seen
    C.name = "Ceyran Eyni"; C.updated_at = iso(X);
    await min(1); check(await until(/Ceyran Eyni/, true), "a row with the same timestamp as the newest one is not missed");
    // 4) quiet minutes: how many rows are sent again (each poll's look-back) and how many requests
    const ROWS = (l) => { const m = /updated_at=gt\.([^&]+)/.exec(l); if (!m) return 0; const c = decodeURIComponent(m[1]); return db.appts.filter((r) => L.pgCmp(r.updated_at, c) > 0).length; };   // 19.12: as times (the check may ask «…262999Z»)
    s.ctl.log.length = 0;
    await min(30);
    const quiet = s.ctl.log.slice(), pollReq = quiet.filter((l) => /^(GET|HEAD) \/rest\/v1\/(appts|readers|staff|breaks)\?/.test(l) && !/date=gte[^&]*&order=/.test(l));
    const resent = quiet.filter((l) => /updated_at=gt/.test(l)).reduce((n, l) => n + ROWS(l), 0);
    const full = quiet.filter((l) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(l)).length;
    console.log("    30 quiet minutes, line down: poll requests " + pollReq.length + " (≈" + pollReq.length * 2 + "/h), rows sent again " + resent + ", whole copies " + full + ", all REST " + quiet.filter((l) => /\/rest\/v1\//.test(l)).length);
    check(full === 0, "no whole copy in 30 quiet minutes: " + full);
    check(pollReq.length <= 100, "30 quiet minutes with the line down: at most ~100 poll requests (were 150: 5 each minute): " + pollReq.length);
    check(pollReq.length >= 60, "the check still runs each minute (bookings changed + counted): " + pollReq.length);
    check(resent <= 6, "quiet minutes: the rows of the last burst are not sent again each minute (were 3 rows × 30): " + resent);
    for (const tb of ["readers", "staff", "breaks"]) { const n = quiet.filter((l) => new RegExp("^HEAD /rest/v1/" + tb + "\\?").test(l)).length; check(n >= 8, tb + " still counted about every 3 minutes: " + n); }
    // 5) after the quiet time: an update just 1 ms newer than the newest seen, an insert, a delete
    D.name = "Delta Yeni"; D.updated_at = iso(X + 1);
    await min(1); check(await until(/Delta Yeni/, true), "an update 1 ms newer than the newest seen shows");
    const F = mk("18:00", "Firuz Yeni", L.R2); F.created_at = F.updated_at = iso(X + 2);
    await min(1); check(await until(/Firuz Yeni/, true), "an insert shows within a minute");
    db.appts = db.appts.filter((r) => r !== E);
    await min(1); check(await until(/Eldar Silinen/, false), "a deletion on another phone is noticed within a minute");
    // a specialist added elsewhere: seen within three checks
    db.readers.push({ id: "b0000000-0000-4000-8000-0000000000aa", name: "Yeni Oxuyan", archived: false, created_at: past, color: null, price: 0, share: 0 });
    s.ctl.log.length = 0; await min(3);
    check(s.ctl.log.some((l) => /^GET \/rest\/v1\/readers\?/.test(l)), "a specialist added elsewhere brings the whole copy within 3 minutes");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
