// 12.12 (bug hunt): «Rezervi uzat» counted «+3 days» from NOW, so a reserve already kept for 7 days (session weeks
// ahead) was refused with «seansa az qalıb» (the session is near) — wrong reason, nothing done. Now: +3 days from the
// reserve's own end, at most 7 days from now and a day before the session; the toast says which limit stopped it.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const now = +new Date(t + "T06:00:00Z"), iso = (ms) => new Date(ms).toISOString(), D = 864e5;
  const db = L.seed();
  const row = (name, date, hu) => ({ id: L.uuid(), reader_id: L.R2, date, time: "12:00", duration: 60, name, phone: "050 111 22 33", price: 0, share: 0, status: "hold", hold_until: iso(hu), note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.OWNER, created_at: iso(now - D), updated_at: iso(now - D) });
  db.appts = [row("Bir Gün", day(30), now + D), row("Yeddi Gün", day(60), now + 30 * D), row("Yaxın Seans", day(3), now + D)];
  const s = await L.open(L.OWNER, { db, clock: t + "T06:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
    const ext = async (nm) => {
      await p.click('#plist .card.hold:has-text("' + nm + '") [data-act="view-appt"]'); await p.waitForTimeout(300);
      await p.click('#sheet [data-act="hold-more"]'); await p.waitForTimeout(600);
      const toast = await p.evaluate(() => { const e = document.querySelector("#toast, .toast"); return e ? e.textContent : ""; });
      await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
      return [Math.round((+new Date(s.db.appts.find((a) => a.name === nm).hold_until) - now) / 36e5), toast];
    };
    const a = await ext("Bir Gün"); check(a[0] === 96, "a 1-day reserve: +3 days from its end = 4 days: " + JSON.stringify(a));
    const b = await ext("Yeddi Gün"); check(b[0] === 720 && /ən uzun/.test(b[1]) && !/seansa az/.test(b[1]), "a 30-day reserve (17.12: the longest is 30 days): the longest already, said so (not «the session is near»): " + JSON.stringify(b));
    const c = await ext("Yaxın Seans"); const lim = Math.round((+new Date(day(3) + "T08:00:00Z") - D - now) / 36e5);
    check(c[0] === lim, "a session in 3 days: up to a day before it: " + JSON.stringify([c, lim]));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
