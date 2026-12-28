// A run-out reserve with «K» whose time is taken already: «Qəbula çevir» asked for the real number first; once it was found and typed,
// the next tap said «this time is taken». Now that is said at once; on a free time the number is still asked for.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const now = +new Date(t + "T06:00:00Z"), db = L.seed(), b = Object.assign({}, db.appts[0], { created_by: L.AGENT, duration: 60 }); db.appts.length = 0;
  const mk = (o) => { const a = Object.assign({}, b, { id: L.uuid() }, o); db.appts.push(a); return a.id; }, out = { phone: "K", status: "hold", hold_until: new Date(now - 864e5).toISOString() };
  const h1 = mk({ name: "Tutulmuş K", date: day(5), time: "09:00", ...out }), h2 = mk({ name: "Boş K", date: day(5), time: "12:00", ...out });
  mk({ name: "Yerinə Yazılan", phone: "050 234 56 72", date: day(5), time: "09:00" });
  const s = await L.open(L.AGENT, { db, clock: t + "T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(10000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(800);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
    const tap = async (id) => { await p.click('[data-act="hold-ok"][data-id="' + id + '"]'); await p.waitForTimeout(300); return p.textContent("#toast"); };
    const m1 = await tap(h1); check(/Yerinə Yazılan/.test(m1), "the time is taken: said first: " + m1);
    const m2 = await tap(h2); check(/əsl nömrəsini yazın/.test(m2), "a free time: the number is asked for: " + m2);
    check(s.db.appts.filter((a) => a.status === "hold").length === 2, "nothing is converted");
  } finally { await s.close(); }
};
