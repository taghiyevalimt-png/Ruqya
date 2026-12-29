// «Günün siyahısı» (the list sent to a specialist in WhatsApp): a booking cancelled or written on another phone while the
// window was open did not change it — the WhatsApp button sent the old list («Kopyala» gave the new one).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], mk = (n, h) => Object.assign({}, a, { id: L.uuid(), reader_id: L.R1, name: n, phone: "050 234 56 78", date: "2026-12-30", time: h, duration: 60, status: "wait", created_by: L.AGENT, created_at: "2026-12-28T08:00:00Z", updated_at: "2026-12-28T08:00:00Z" });
  db.appts = [mk("Gələn Pasiyent", "10:00"), mk("Ləğv Edən", "12:00")];
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-29T10:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="day"]'); await p.locator('[data-act="daylist"]').first().click(); await p.locator("#sheet .dlist").first().waitFor();
    const wa = () => p.evaluate(() => [].map.call(document.querySelectorAll("#sheet .dlist a.wa"), (x) => decodeURIComponent(x.href)).join("\n"));
    check(/Ləğv Edən/.test(await wa()), "both are in the list first");
    const b = db.appts[1]; Object.assign(b, { status: "cancel", updated_at: "2026-12-29T10:00:05Z" }); s.ctl.rt("UPDATE", "appts", b, { id: b.id }); await p.waitForTimeout(1200);
    const w = await wa();
    check(!/Ləğv Edən/.test(w) && /Gələn Pasiyent/.test(w), "the WhatsApp text has the cancelled patient: " + w);
    check(!/Ləğv Edən/.test(await p.locator("#sheet").textContent()), "and so does the list on the screen");
  } finally { await s.close(); }
};
