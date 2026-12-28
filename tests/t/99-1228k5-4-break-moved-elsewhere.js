// A break's window was open here while another phone moved the one-day break to another day / gave a series other week days; renaming it
// here put the old day back (the other half of 99-1228h8-07). What is changed here still wins.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const wd = (d) => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7 + 1, D = (n) => L.bakuToday(n), mk = (o) => Object.assign({ id: L.uuid(), title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: L.R1, days: null, date_from: D(1), date_to: null, skip: null, mday: null, created_at: "2026-11-01T00:00:00Z" }, o);
  const run = async (row, remote, act, ok) => {
    const db = L.seed(); db.breaks = [mk(row)]; const id = db.breaks[0].id, s = await L.open(L.OWNER, { db, rt: true }), b = () => s.db.breaks.find((x) => x.id === id);
    try {
      const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.locator('[data-act="brk-open"]').first().click(); await p.click('[data-act="brk-edit-all"]'); await p.locator("#b-title").waitFor();
      Object.assign(b(), remote); s.ctl.rt("UPDATE", "breaks", b(), { id }); await p.waitForTimeout(900);
      await p.fill("#b-title", "Yeni ad"); if (act) await act(p); await p.click('[data-act="save-break"]'); await p.waitForTimeout(1200);
      check(s.db.breaks.length === 1 && b().title === "Yeni ad", "renamed: " + JSON.stringify(s.db.breaks)); ok(b()); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  };
  const one = { date_to: D(1) }, mv = { date_from: D(4), date_to: D(4) }, js = JSON.stringify;
  await run(one, mv, null, (b) => check(b.date_from === D(4) && b.date_to === D(4), "the other phone's day is undone: " + b.date_from + "–" + b.date_to));
  await run(one, mv, (p) => p.fill("#b-date", D(6)), (b) => check(b.date_from === D(6) && b.date_to === D(6), "the day chosen here: " + b.date_from));
  const w = wd(D(1)), w2 = w % 7 + 1, w3 = w2 % 7 + 1, two = [w, w3].sort();
  await run({ days: [w], date_from: D(1) }, { days: [w2] }, null, (b) => check(js(b.days) === js([w2]), "the other phone's week day is undone: " + js(b.days)));
  await run({}, { days: two }, null, (b) => check(js(b.days) === js(two), "the other phone's week days are undone: " + js(b.days)));
};
