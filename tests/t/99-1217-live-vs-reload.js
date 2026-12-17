// 17.12 (three-way bug hunt, reviewer 1): a live change that arrives while a full reload — or the periodic «what
// changed» check — is on its way was overwritten by that older answer: a booking another phone had just written vanished
// from the screen, a deleted one came back, a renamed one showed its old name, until the next check 2–3 minutes later
// (a time looked free while it was taken). Now the live changes of bookings are put on again after the reload's
// answer, and an older copy never replaces a newer one.
const L = require("../lib");
const { check } = L;
const SB = "https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports = async () => {
  const d = L.bakuToday(0), iso = (ms) => new Date(ms).toISOString();
  const db = L.seed(); db.appts = [];
  const mk = (o) => Object.assign({ id: L.uuid(), reader_id: L.R2, date: d, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", phone: "", created_by: L.OWNER, created_at: iso(Date.now() - 864e5), updated_at: iso(Date.now() - 864e5) }, o);
  const old = mk({ time: "09:00", name: "Kohne", phone: "050 111 11 11" }), gone = mk({ time: "12:00", name: "Silinen", phone: "050 333 33 33" });
  db.appts.push(old, gone);
  const s = await L.open(L.AGENT, { db, rt: true, clock: Date.now(), viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    check(s.ctl.rtJoined, "the live line is up");
    const shown = () => p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent.replace(/\s+/g, " ").trim().slice(0, 12)).join(" | "));
    // the next matching request is held; when let go it is answered with the server's copy from BEFORE the change
    // (the change is put into the mock's database only after that answer is out)
    const hold = async (re) => { let release, held = false; const gate = new Promise((r) => (release = r));
      const h = async (route) => { const u = route.request().url();
        if (route.request().method() === "GET" && re.test(u) && !held) { held = true; await gate; }
        return route.fallback(); };
      await s.context.route(SB + "/rest/v1/appts*", h);
      return { isHeld: () => held, release: async (then) => { release(); await p.waitForTimeout(300); then(); await p.waitForTimeout(1200); await s.context.unroute(SB + "/rest/v1/appts*", h); } }; };

    // 1) a full reload in flight; meanwhile another phone writes a booking and deletes one
    let g = await hold(/date=gte.*select=\*|select=\*.*date=gte/);
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    for (let i = 0; i < 50 && !g.isHeld(); i++) await p.waitForTimeout(100);
    check(g.isHeld(), "(a full reload is on its way)");
    const nw = mk({ time: "15:00", name: "YeniYazi", phone: "050 222 22 22", created_at: iso(Date.now()), updated_at: iso(Date.now()) });
    s.ctl.rt("INSERT", "appts", nw); s.ctl.rt("DELETE", "appts", null, { id: gone.id });
    await p.waitForTimeout(600);
    const mid = await shown(); check(/YeniYazi/.test(mid) && !/Silinen/.test(mid), "(the live changes are on the screen: " + mid + ")");
    await g.release(() => { db.appts.push(nw); db.appts.splice(db.appts.indexOf(gone), 1); });
    const a1 = await shown();
    check(/YeniYazi/.test(a1) && !/Silinen/.test(a1) && /Kohne/.test(a1), "the reload's older answer does not wipe the live changes: " + a1);

    // 2) the periodic check in flight; meanwhile the booking is renamed and moved
    g = await hold(/updated_at=gt/);
    Object.assign(old, { updated_at: iso(Date.now() - 3000) });   // inside the 90 s the check looks back
    for (let m = 0; m < 5 && !g.isHeld(); m++) { await p.clock.fastForward(60000); await p.waitForTimeout(500); }
    check(g.isHeld(), "(the periodic check is on its way)");
    const x2 = Object.assign({}, old, { name: "AdIki", time: "11:00", updated_at: iso(Date.now()) });
    s.ctl.rt("UPDATE", "appts", x2, { id: old.id });
    await p.waitForTimeout(500);
    await g.release(() => Object.assign(old, x2));
    const a2 = await shown();
    check(/AdIki/.test(a2) && !/Kohne/.test(a2), "the check's older copy does not replace the newer one: " + a2);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
