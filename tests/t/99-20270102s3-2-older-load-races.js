// 02.01.2027 (round 10, helper 3): an older month is on its way (a weak line) and something else comes in meanwhile.
//  a) a full load ends first: «Köhnə məlumatlar yüklənir…» stayed on the screen although everything was there;
//  b) a full load that began earlier put back the usual weeks: the old month was joined to them over a hole — the days between stood empty;
//  c) a booking of that month moved to today on another phone: the older answer put it back on its old day, its new time looked free; a deleted one came back.
const L = require("../lib");
module.exports = async () => {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); }, T0 = "2027-01-20";
  const mk = (date, name) => ({ id: L.uuid(), reader_id: L.R1, date, time: "10:00", duration: 60, name, phone: "050 234 56 78", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: date + "T06:00:00Z", updated_at: date + "T06:00:00Z" });
  for (const k of ["a", "b", "c"]) {
    const db = L.seed(); db.appts = ["2026-08-15", "2026-10-15", "2026-11-05", "2026-11-06", T0].map((d) => mk(d, "P" + d.slice(5).replace("-", "")));
    const s = await L.open(L.OWNER, { db, clock: T0 + "T06:00:00Z", rt: true }), p = s.page, W = (n) => p.waitForTimeout(n); p.setDefaultTimeout(20000);
    try {
      await p.locator('#cal [data-act="view-appt"]').waitFor(); for (let i = 0; i < 80 && !s.ctl.rtJoined; i++) await W(100); await W(5500);   // the check 4 s after the live line is over
      const g = {}, hold = (x) => { g[x] = {}; g[x].w = new Promise((r) => { g[x].go = r; }); }, free = (x) => { const q = g[x]; delete g[x]; q.go(); };
      await s.context.route(/rest\/v1\/appts\?/, async (r) => { const u = new URL(r.request().url()), d = u.searchParams.getAll("date"); if (r.request().method() !== "GET" || u.searchParams.get("select") !== "*") return r.fallback();
        if (d.length === 2 && g.old) { const [x, y] = d.map((z) => z.split(".")[1]), body = JSON.stringify(db.appts.filter((z) => z.date >= x && z.date < y)); await g.old.w; return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body }); }
        if (d.length === 1 && /^gte/.test(d[0]) && g.full) await g.full.w; return r.fallback(); });
      const go = async (d) => { await p.evaluate((x) => window.ruqyaOpen(x, false), d); await W(700); }, has = (n) => p.evaluate((x) => [...document.querySelectorAll('#main [data-act="view-appt"]')].some((e) => e.textContent.includes(x)), n);
      const until = async (n) => { for (let i = 0; i < 40 && !await has(n); i++) await W(100); return has(n); }, note = () => p.evaluate(() => [...document.querySelectorAll("#main .note")].map((e) => e.textContent).join("|"));
      const full = async () => { s.ctl.rt("INSERT", "staff", { id: L.uuid(), name: "Yeni", role: "agent" }); await W(1000); };
      if (k === "a") { hold("old"); await go("2026-11-05"); await full(); ok(await until("P1105"), "a: the full load brought the day"); free("old"); await W(1200); ok(await note() === "", "a: nothing is loading any more: " + await note()); }
      if (k === "b") { await go("2026-10-15"); ok(await until("P1015"), "(b: October is there)"); await go(T0); hold("full"); await full(); hold("old"); await go("2026-08-15"); free("full"); await W(1200); free("old");
        ok(await until("P0815"), "b: August is there"); await go("2026-10-15"); await W(500); ok(await until("P1015"), "b: October is not empty"); }
      if (k === "c") { hold("old"); await go("2026-11-05"); const [a, x] = ["P1105", "P1106"].map((n) => db.appts.find((z) => z.name === n)); Object.assign(a, { date: T0, time: "16:00", updated_at: T0 + "T06:00:30Z" }); s.ctl.rt("UPDATE", "appts", a, { id: a.id });
        db.appts.splice(db.appts.indexOf(x), 1); s.ctl.rt("DELETE", "appts", null, { id: x.id }); await W(500); free("old"); await W(1000);
        ok(!await has("P1105"), "c: not on its old day"); await go("2026-11-06"); ok(!await has("P1106"), "c: the deleted one stays deleted"); await go(T0); ok(await until("P1105"), "c: on its new day"); }
      ok(!s.errors.length, k + ": page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
  L.check(!bad.length, bad.join(" || "));
};
