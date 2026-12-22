// 22.12: «Zəng» dialled the number as typed: 994501234567 (no «+»), +9940501234567, 501234567 — no such numbers; WhatsApp's link was right.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const W = { "994501234567": "+994501234567", "+994 (0)50 123 45 67": "+994501234567", "50 123 45 67": "0501234567", "8 999 123 45 67": "+79991234567", "8 050 123 45 67": "+994501234567", "050 123 45 67": "0501234567", "+994 50 123 45 67": "+994501234567", "+49 151 23456789": "+4915123456789", "00994 50 123 45 67": "+994501234567", "012 345 67 89": "0123456789", "+90 532 123 45 67": "+905321234567" };
  const db = seed(), b = db.appts[0]; db.appts = Object.keys(W).map((phone, i) => Object.assign({}, b, { id: b.id.slice(0, -2) + String(10 + i), time: String(8 + i).padStart(2, "0") + ":00", duration: 30, name: "P" + i, phone }));
  const s = await open(OWNER, { db });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(500);
    const got = await p.evaluate(() => [...document.querySelectorAll("#main .card")].map((c) => [c.querySelector("b").textContent.match(/P\d+/)?.[0], (c.querySelector('a[href^="tel:"]') || {}).href]).filter((x) => x[0]));
    const bad = got.filter(([n, h]) => h !== "tel:" + Object.values(W)[+n.slice(1)]).map(([n, h]) => Object.keys(W)[+n.slice(1)] + " → " + h);
    check(got.length === 11 && !bad.length, bad.join("; ") || "cards: " + got.length);
  } finally { await s.close(); }
};
