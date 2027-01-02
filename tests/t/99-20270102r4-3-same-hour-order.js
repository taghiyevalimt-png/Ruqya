// 02.01.2027: two bookings (or breaks) at one hour stood in the order they had come to this phone: another order on another phone, and they
// changed places by themselves after a reload (list, «Təsdiq», «Ləğv olunanlar», calendar halves, breaks).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const D = "2027-02-11", at = "2027-02-10T08:00:00+00:00", db = L.seed(), T = db.appts[0], id = (c) => c + "0000000-0000-4000-8000-000000000001";
  const a = (c, name, o) => Object.assign({}, T, { id: id(c), date: D, time: "18:00", name, phone: "050 234 56 7" + parseInt(c, 16) % 10, created_at: at, updated_at: at }, o);
  const b = (c, title) => ({ id: id(c), title, start_time: "20:00", end_time: "20:30", reader_id: null, days: null, date_from: D, date_to: D, skip: null, mday: null, created_at: at });
  db.appts = [a("f", "Birinci"), a("e", "Ləğv Bir", { status: "cancel", time: "12:00" }), a("d", "Satılan", { status: "cancel", follow: 3, time: "14:00" })]; db.breaks = [b("f", "Fas Bir")];
  const s = await L.open(L.OWNER, { db, rt: true, clock: D + "T06:00:00Z" });
  try {
    const p = s.page, ready = async () => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); s.ctl.rtJoined || await p.waitForTimeout(1500); await p.waitForTimeout(2500); };
    const names = async () => { const o = {}, pick = (re) => p.evaluate((r) => (document.getElementById("main").textContent.match(new RegExp(r, "g")) || []).join(" "), re);
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(400); o.grid = await pick("Satılan|Yerinə|Fas Bir|Fas İki"); await p.click('#top [data-act="view"][data-id="list"]'); await p.waitForTimeout(400); o.list = await pick("Birinci|İkinci"); await p.click('#top [data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
      await p.click('#tabs [data-tab="patients"]'); for (const x of ["conf", "cancel"]) { await p.click('#main [data-act="p-sec"][data-id="' + x + '"]'); await p.waitForTimeout(700); o[x] = await pick(x === "conf" ? "Birinci|İkinci" : "Ləğv Bir|Ləğv İki"); } return o; };
    await ready(); const add = (t, r) => { db[t].push(r); s.ctl.rt("INSERT", t, { ...r }, null); };
    add("appts", a("1", "İkinci", { reader_id: L.R2 })); add("appts", a("2", "Ləğv İki", { reader_id: L.R2, status: "cancel", time: "12:00" })); add("appts", a("3", "Yerinə", { time: "14:00" })); add("breaks", b("1", "Fas İki")); await p.waitForTimeout(900);
    const live = await names(); await p.reload(); await ready(); const fresh = await names();
    const bad = Object.keys(live).filter((k) => live[k] !== fresh[k] || live[k].split(" ").length < 2).map((k) => k + ": «" + live[k] + "» -> after a reload «" + fresh[k] + "»");
    check(!bad.length, bad.join(" ; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
