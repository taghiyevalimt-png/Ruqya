// 13.12 (owner, urgent): Amina wrote two clients (Yusif 13.12 19:30 Rizvan; Nailə 20.12 10:30 Loğman) — the app showed
// them, the database never got them: her account sent no request at all that day (not even the hourly sign-in renewal).
// supabase-js 2.45 takes a browser lock (navigator.locks, «lock:sb-…-auth-token») before every request and waits for it
// forever; a phone that put the app in the background during a renewal can keep that lock — from then on nothing is sent
// and no error comes, so the booking stays on the screen as «saved». Here the lock is held by someone else (as stuck):
// the booking must still reach the server (our own lock waits 10 s at most), and it must not look saved while it is not.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const s = await L.open(L.AGENT, { db: L.seed(), viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // the sign-in lock gets stuck (held and never let go)
    const lk = await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); navigator.locks.request("lock:" + k, () => new Promise(() => {})); return k; });
    check(lk, "the session key is found");
    await p.waitForTimeout(300);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    const d = day(7);
    await p.fill("#f-line", "Yusif 050 457 02 62 " + +d.slice(8, 10) + "." + d.slice(5, 7) + " 19:30 Əli"); await p.waitForTimeout(200);
    await p.click('#sheet [data-act="save-appt"]');
    // the server has it within 15 s (our lock gives up waiting after 10 s)
    let got = null; for (let i = 0; i < 30 && !got; i++) { await p.waitForTimeout(500); got = s.db.appts.find((a) => a.name === "Yusif"); }
    check(got && got.date === d, "the booking reaches the server although the browser lock is stuck: " + JSON.stringify(got && [got.date, got.time]));
    // a second booking after it goes through too (nothing stays queued behind the stuck lock)
    await p.waitForTimeout(500);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    const d2 = day(14);
    await p.fill("#f-line", "Nailə 055 486 99 47 " + +d2.slice(8, 10) + "." + d2.slice(5, 7) + " 10:30 Əli"); await p.waitForTimeout(200);
    await p.click('#sheet [data-act="save-appt"]');
    let g2 = null; for (let i = 0; i < 30 && !g2; i++) { await p.waitForTimeout(500); g2 = s.db.appts.find((a) => a.name === "Nailə"); }
    check(g2 && g2.date === d2, "the second booking reaches the server too");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
