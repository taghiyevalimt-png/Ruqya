// 22.12 (d-05, telNum): «994…» without «+» was corrected, a foreign number without «+» (905321234567, 971501234567) is still dialled as
// typed — no such number; the WhatsApp button beside it goes to the right one.
const B = require("../blk"), { L } = B, { check } = L;
module.exports = async () => {
  const db = L.seed(), T = { "905321234567": "+905321234567", "380 50 123 45 67": "+380501234567", "+90 532 123 45 68": "+905321234568", "0090 532 123 45 69": "00905321234569", "050 111 22 33": "0501112233", "8 999 123 45 67": "+79991234567", "994501112234": "+994501112234", "012 345 67 89": "0123456789" }, bad = [];
  db.appts = Object.keys(T).map((ph, i) => B.ap({ phone: ph, name: "P" + i, date: L.bakuToday(1), time: (9 + i < 10 ? "0" : "") + (9 + i) + ":00" }));
  const s = await B.start(L.OWNER, db), p = s.page;
  try {
    await B.sec(p, "conf");
    const got = await p.evaluate(() => { const o = {}; document.querySelectorAll("#plist .card").forEach((c) => { const a = c.querySelector('a[href^="tel:"]'); o[c.querySelector(".who b").textContent.replace(/[^P\d]/g, "")] = a && a.getAttribute("href").slice(4); }); return o; });
    Object.keys(T).forEach((ph, i) => { if (got["P" + i] !== T[ph]) bad.push("«" + ph + "» is dialled as " + got["P" + i]); });
    check(!bad.length, bad.join("; ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
