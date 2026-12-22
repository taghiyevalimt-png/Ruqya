// 22.12: with the 🚫 before it a name often takes one line more — on a phone with several specialists the last line of an hour's
// block («Əliyeva») was cut at the bottom edge, and 30 minutes of a VIP with a long name lost the end of the name. The sign and the
// whole name are inside the block: 60, 90 and 180 minutes and 30 minutes, with ✅✅, a reserve, «Satış edildi», ⭐VIP.
const { open, check, OWNER, AGENT, seed, bakuToday, uuid } = require("../lib");
const now = new Date().toISOString(), rid = (i) => "aaaaaaaa-0000-4000-8000-00000000000" + (i + 1);
const row = (o) => Object.assign({ id: uuid(), date: bakuToday(), time: "10:00", duration: 90, name: "X", phone: "", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
const N = ["Aysel Məmmədova", "Zeynəb Əliyeva", "Məhəmməd Quliyev", "Fatimə Hüseynova", "Nərmin İsmayılova", "Li Çen", "Əbdürrəhman Hacıməmmədzadə oğlu"];
module.exports = async () => {
  const bad = [];
  for (const [vip, w] of [[false, 390], [true, 390], [true, 320]]) {
    const db = seed(); db.appts = []; db.readers = N.map((n, i) => ({ id: rid(i), name: "Mütəxəssis" + (i + 1), archived: false, created_at: "2026-11-01T00:00:0" + i + "Z", color: ["#c9a24a", "#4a7fc9", "#c0392b", "#27ae60", "#8e44ad", "#222222", "#16a085"][i], price: 0, share: 0 }));
    N.forEach((name, i) => { const phone = "050111000" + i; for (const d of [-2, -3]) db.appts.push(row({ name, phone, reader_id: rid(0), date: bakuToday(d), status: "cancel" }));
      if (vip) for (let k = 0; k < 6; k++) db.appts.push(row({ name, phone, reader_id: rid(0), date: bakuToday(-10 - k) })); });
    for (let j = 0; j < 7; j++) [["08:00", 30, { confirmed: true }], ["08:30", 60, { confirmed: true }], ["09:30", 90, { confirmed: true }], ["11:00", 60, { status: "hold", hold_until: new Date(Date.now() + 2 * 864e5).toISOString() }], ["12:00", 60, { status: "cancel", follow: 3 }], ["13:00", 180, {}], ["22:00", 60, {}], ["23:00", 30, {}]]
      .forEach(([time, duration, o], k) => { const i = (j + k) % 7; db.appts.push(row({ name: N[i], phone: "050111000" + i, reader_id: rid(j), time, duration, ...o })); });
    const s = await open(OWNER, { db, viewport: { width: w, height: 844 } }), p = s.page, tag = (vip ? "VIP " : "") + w;
    try {
      await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2300);
      const l = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => { const b = e.querySelector("b"), i = b.querySelector(".cxs"), r = document.createRange(); r.selectNodeContents(b.lastChild); const q = [...r.getClientRects()].pop(), a = e.getBoundingClientRect(), c = i && i.getBoundingClientRect();
        return { t: e.textContent.slice(0, 40), h: Math.round(a.height), tiny: e.classList.contains("tiny"), low: Math.round((q.bottom - a.bottom) * 10) / 10, right: q.right <= a.right + 0.5, sign: !!c && c.top >= a.top - 0.5 && c.left >= a.left && c.right <= a.right && c.bottom <= a.bottom }; }));
      if (l.length !== 56) bad.push(tag + ": blocks " + l.length);
      for (const x of l) if (!x.sign || !x.right || x.low > (x.tiny ? 0 : -1)) bad.push(tag + ": " + JSON.stringify(x));
      check(!s.errors.length, s.errors.join(" | "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.length + ": " + bad.slice(0, 6).join("; "));
};
