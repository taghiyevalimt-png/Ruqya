// 30.12: a weak line loses ONE small answer while the bookings come. (1) A first sign-in without the settings row and the black list: the
// working hours stayed unknown for up to 3 hours — a booking on a day off was written without the warning, and a black number was not shown.
// (2) A phone back in the app whose list of breaks got no answer: a break added meanwhile was not seen until the next return.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), day = L.bakuToday(2), hrs = {}; for (let i = 1; i <= 7; i++) hrs[i] = ["20:00", "21:00"];
  db.app_settings = [{ id: "work", value: { r: { [L.R1]: hrs } } }];
  db.blocked_phones = [{ id: L.uuid(), phone: "055 234 56 78", k: "552345678", name: "Qara", note: "", blocked_by: L.OWNER, created_at: new Date().toISOString() }];
  const lose = { app_settings: 0, blocked_phones: 0, breaks: 0 }, lost = { app_settings: 0, blocked_phones: 0, breaks: 0 };
  const s = await L.open(null, { db, rt: true });
  try {
    const p = s.page; p.setDefaultTimeout(15000);
    await s.context.route(/\/rest\/v1\/(app_settings|blocked_phones|breaks)\?/, (r) => { const t = /v1\/(\w+)\?/.exec(r.request().url())[1];
      if (r.request().method() === "GET" && lose[t] > 0) { lose[t]--; lost[t]++; return r.abort("connectionreset"); } return r.fallback(); });
    lose.app_settings = lose.blocked_phones = 1;
    s.ctl.uid = L.AGENT;
    await p.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [L.tokenKey, JSON.stringify(L.session(L.AGENT))]);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(11000);
    check(lost.app_settings === 1 && lost.blocked_phones === 1, "both answers were lost once: " + JSON.stringify(lost));
    await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Yeni Pasiyent");
    await p.fill("#f-phone", "055 234 56 78"); await p.waitForTimeout(400);
    const blk = await p.evaluate(() => { const e = document.querySelector("#f-blk"); return !!e && !e.hidden; });
    await p.fill("#f-phone", "050 234 56 78"); await p.fill("#f-date", day); await p.fill("#f-time", "12:00"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(!db.appts.some((a) => a.name === "Yeni Pasiyent"), "a booking outside the working hours is written without the warning");
    check(blk, "the black number is said while it is typed");
    await p.evaluate(() => { document.querySelectorAll("#f-name,#f-phone").forEach((e) => { e.value = ""; }); }); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500);
    // (2) back in the app: the list of breaks gets no answer once
    const vis = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    await vis(true); db.breaks.push({ id: L.uuid(), reader_id: L.R1, title: "Yeni Fasilə", start_time: "13:00", end_time: "14:00", days: null, date_from: null, date_to: null, skip: null, mday: null, created_at: new Date().toISOString() });
    await p.evaluate(() => { const n = Date.now; Date.now = () => n() + 40000; }); lose.breaks = 1; await vis(false); await p.waitForTimeout(9000);
    check(lost.breaks === 1, "the breaks were asked for on coming back and lost: " + lost.breaks);
    check(/Yeni Fasilə/.test(await p.textContent("#main")), "the break added meanwhile is on the calendar");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
