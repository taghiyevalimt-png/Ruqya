// 18.12 (round 6): the patient card's older visits (read from the server, ruqya_hist_visits) lost the ✅✅✅
// «Satış edildi» mark: the server gives such a row as status wait (a visit) and, since sql/2026-12-18-hist-visits-sold.sql,
// sold:true. The card shows the gold tag for it as for a recent one; it stays a visit, never a cancel.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), now = new Date().toISOString(), past = new Date(Date.now() - 400 * 864e5).toISOString();   // written long ago: not in the first load
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-3), time: "10:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: now, updated_at: now }, o); db.appts.push(r); return r; };
  mk({ name: "Satis Adam", phone: "050 700 00 01", date: L.bakuToday(-100), status: "cancel", follow: 3, created_at: past, updated_at: past });   // old, sold
  mk({ name: "Satis Adam", phone: "050 700 00 01", date: L.bakuToday(-130), status: "cancel", follow: 1, created_at: past, updated_at: past });   // old, cancelled
  mk({ name: "Satis Adam", phone: "050 700 00 01", date: L.bakuToday(-160), created_at: past, updated_at: past });                               // old, visit
  mk({ name: "Satis Adam", phone: "050 700 00 01", date: L.bakuToday(-5) });                                 // recent
  const s = await L.open(L.OWNER, { db, clock: L.bakuToday() + "T09:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    await p.click('#plist .prow:has-text("Satis Adam") [data-act="patient"]'); await p.waitForTimeout(2500);
    const vis = await p.$$eval("#sheet .pvisit", (l) => l.map((e) => e.querySelector(".pv-top").innerText.replace(/\s+/g, " ").trim()));
    const tags = await p.$$eval("#sheet .pvisit .pv-top .tag", (l) => l.map((e) => e.textContent));
    check(s.ctl.log.some((x) => /rpc\/ruqya_hist_visits/.test(x)), "the old visits come from the server");
    check(vis.length === 4, "the card lists the 4 visits (3 old from the server): " + JSON.stringify(vis));
    check(tags.length === 1 && /(\u2705\u2705\u2705|\+\+\+)\s*Satış edildi/.test(tags[0]), "the old sold visit has the ✅✅✅ «Satış edildi» tag: " + JSON.stringify(tags));
    const sold = vis.find((t) => /Satış edildi/.test(t)) || "";
    check(!/Ləğv/.test(sold), "the sold visit is not shown as a cancel: " + sold);
    check(vis.filter((t) => /Ləğv/.test(t)).length === 1, "the cancelled old visit is still a cancel: " + JSON.stringify(vis));
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
