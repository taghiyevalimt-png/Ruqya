// 03.12 (owner: «ищи ошибки … и возможные ошибки в будущем»). Live logs 03.12 04:33–04:34 UTC: a Samsung phone woke up
// and read the whole copy 28 times in 20 seconds (each start of a full load threw the previous one away, so on a slow
// line none finished and every next signal — online, back in the app, the live line coming back — started yet another).
// Now a full load asked for while one is on its way waits for it and runs once after it (at most two), and the screen
// still gets what changed in the meantime. Also: a load refused with 401 (the sign-in token ran out a moment earlier,
// seen in the same logs) renews the sign-in and loads again at once instead of saying «no internet» for 15 seconds.
const { open, check, OWNER, R1, bakuToday, uuid } = require("../lib");
const full = (log) => log.filter((x) => /^GET \/rest\/v1\/appts\?select=\*&date=gte\./.test(x)).length;
module.exports = async () => {
  const s = await open(OWNER);
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // a slow line: every answer takes 0.6 s (no write fails)
    s.ctl.chaos = { delay: 600, fail: 0, drop: 0, rnd: () => 0.999 };
    s.ctl.log.length = 0;
    // five signals within half a second (as on waking: online, visibility, live line back, …)
    await p.evaluate(() => { for (let i = 0; i < 5; i++) setTimeout(() => window.dispatchEvent(new Event("online")), i * 100); });
    await p.waitForTimeout(250);
    // something changed on the server while the first load is on its way
    s.db.appts.push({ id: uuid(), reader_id: R1, date: bakuToday(), time: "15:00", duration: 90, name: "Gec Gələn", phone: "050 999 88 77", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    await p.waitForTimeout(5000);
    const n = full(s.ctl.log);
    check(n >= 1 && n <= 2, "at most two full loads for five signals, got " + n + ": " + s.ctl.log.filter((x) => /appts\?select=\*&date/.test(x)).join(" | "));
    check(/Gec Gələn/.test(await p.textContent("#main")), "the change made during the first load is on the screen");
    s.ctl.chaos = null;

    // the token ran out: the load is refused (401), the app renews the sign-in and loads again at once
    s.db.appts.push({ id: uuid(), reader_id: R1, date: bakuToday(), time: "18:00", duration: 90, name: "Token Sonrası", phone: "050 999 88 66", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    s.ctl.expired = true; s.ctl.log.length = 0;
    await p.evaluate(() => { window.__sawFail = false; const t = setInterval(() => { if (/yükləmək olmadı/.test(document.body.innerText)) window.__sawFail = true; }, 50); setTimeout(() => clearInterval(t), 3000); window.dispatchEvent(new Event("online")); });
    await p.waitForTimeout(3000);
    check(s.ctl.log.some((x) => /^POST \/auth\/v1\/token/.test(x)), "the sign-in was renewed: " + s.ctl.log.slice(0, 8).join(" | "));
    check(!s.ctl.log.some((x) => /readers\?select=id%2Cname%2Carchived%2Ccreated_at&/.test(x)), "a refused load does not fall back to the list without colours: " + s.ctl.log.filter((x) => /readers/.test(x)).join(" | "));
    check(await p.evaluate(() => [...document.querySelectorAll("#main [style*='#c9a24a' i], #main [style*='201, 162, 74']")].length > 0) || /#c9a24a/i.test(await p.innerHTML("#main")), "the specialist's colour is still drawn");
    check(/Token Sonrası/.test(await p.textContent("#main")), "loaded again at once after the renewal");
    check(!(await p.evaluate(() => window.__sawFail)), "no «could not load» message for a renewed token");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
