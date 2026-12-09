// 09.12 (bug hunt after the owner's «ищи ошибки… проверь прям каждую точку»):
// 1) «Bütün gün» showed 09:00–22:00 only: a session at 08:00 or 23:00 stayed out of sight on the one screen. Now the
//    day's range grows to its first and last session; a day without such sessions stays 09:00–22:00.
// 2) «Hamısı N» on the calendar counted the cancelled ones, which the calendar no longer draws.
// 3) A booking's window with three actions (a session that took place) left two empty places on the right.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(), now = new Date().toISOString(); db.appts = [];
  const add = (time, dur, name, st) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date: t, time, duration: dur, name, phone: "050 111 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
  add("08:00", 60, "Səhər", "wait"); add("12:00", 60, "Gün", "wait"); add("23:00", 60, "Gec", "wait"); add("14:00", 60, "Ləğv", "cancel"); add("10:00", 60, "Keçdi", "done");
  const s = await L.open(L.OWNER, { db, clock: t + "T05:30:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const sight = () => p.evaluate(() => { const c = document.getElementById("cal"), cr = c.getBoundingClientRect(), f = c.querySelector(".cal-foot").getBoundingClientRect();
      const inS = (r) => r.top >= cr.top - 1 && r.bottom <= f.top + 1;
      const ax = [...c.querySelectorAll(".axis span")].filter((e) => inS(e.getBoundingClientRect())).map((e) => e.textContent);
      return { ev: [...c.querySelectorAll(".ev")].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.querySelector("b").textContent.trim() + ":" + inS(e.getBoundingClientRect())), ax: ax[0] + "…" + ax[ax.length - 1],
        all: (document.querySelector('#main .calf [data-f=""]') || {}).textContent }; });
    const a = await sight();
    check(a.ev.length === 4 && a.ev.every((x) => /:true$/.test(x)), "a session at 08:00 and one at 23:00: the whole day on the one screen: " + JSON.stringify(a));
    check(a.all === "Hamısı 4", "«Hamısı» counts what the calendar shows (not the cancelled one): " + a.all);
    await p.evaluate(() => document.querySelector('[data-act="shift"][data-n="1"]').click()); await p.waitForTimeout(900);
    check((await sight()).ax === "09:00…22:00", "another day: 09:00–22:00 as usual");
    await p.evaluate(() => document.querySelector('[data-act="shift"][data-n="-1"]').click()); await p.waitForTimeout(900);
    check((await sight()).ev.every((x) => /:true$/.test(x)), "back: the whole day again");
    await p.click("#cal >> text=Keçdi"); await p.locator("#sheet .qacts").waitFor();
    const q = await p.evaluate(() => { const r = document.querySelector("#sheet .qacts").getBoundingClientRect(); const qs = [...document.querySelectorAll("#sheet .qacts .qa")].map((x) => x.getBoundingClientRect()); return { n: qs.length, used: Math.round(qs.reduce((m, x) => m + x.width, 0)), w: Math.round(r.width) }; });
    check(q.n >= 2 && q.used >= q.w - 4 * q.n - 2, "fewer actions fill the row (no empty places): " + JSON.stringify(q));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
