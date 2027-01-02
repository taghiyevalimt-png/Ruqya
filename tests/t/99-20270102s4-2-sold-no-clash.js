// 02.01.2027 (s4): «Satış edildi» takes no time (its own note says so), and a patient may be written on it — yet in «Siyahı» its silver card said
// in red «Vaxt başqa qəbulla üst-üstə düşür», while the new booking beside it said nothing. Two real bookings that overlap are still told.
const { open, check, OWNER, AGENT, R1, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), mk = (time, name, o) => ({ id: uuid(), reader_id: R1, date: "2027-01-20", time, duration: 60, name, phone: "050 222 33 1" + time.slice(1, 2), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: "2027-01-10T08:00:00Z", updated_at: "2027-01-10T08:00:00Z", ...o });
  db.appts = [mk("15:00", "Satılan", { status: "cancel", follow: 3 }), mk("15:00", "Yenisi"), mk("17:00", "Birinci"), mk("17:30", "İkinci")];
  const s = await open(OWNER, { db, clock: "2027-01-20T09:00:00Z" });
  try {
    const p = s.page; await p.waitForSelector("#tabs:not([hidden])"); await p.waitForTimeout(1200);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForSelector("#main .card.compact");
    const c = await p.evaluate(() => [].map.call(document.querySelectorAll("#main .card.compact"), (x) => ({ t: x.textContent, silv: x.classList.contains("silv"), w: !!x.querySelector(".tag.warn") })));
    const g = (n) => c.find((x) => x.t.includes(n));
    check(c.length === 4 && g("Satılan").silv, "the cards are there: " + JSON.stringify(c));
    check(!g("Satılan").w, "a sold one takes no time: no red line"); check(!g("Yenisi").w, "nor the new one");
    check(g("Birinci").w && g("İkinci").w, "two real bookings that overlap: both say so");
    check(!s.errors.length, "no errors: " + s.errors.join());
  } finally { await s.close(); }
};
