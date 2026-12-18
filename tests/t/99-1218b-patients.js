// 18.12 (round 5, patients section):
// 1) the patient card with older visits (ruqya_hist_visits) asked the server again on every redraw after a failed
//    read — offline or a server error gave an endless loop of requests (hundreds a second) while the card was open;
//    now once per 20 s, and the card tries again by itself;
// 2) «Hamısını kontaktlara əlavə et» / the contacts file took the whole phone field «050 … / 055 …» as one number
//    (the contact could not be dialled); now the first number, as «Zəng» and WhatsApp;
// 3) «Eyni nömrə, fərqli ad»: the merge found its group by its place in the list — when the list changed under the
//    open window (another admin merged a group), «Bu adı saxla» did nothing at all; now by the chosen patient;
// 4) the card's «Yazdı: …, 13 noyabr» for a booking written in another year had no year.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), past = new Date(Date.now() - 400 * 864e5).toISOString(), now = new Date().toISOString();
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-3), time: "10:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: now, updated_at: now }, o); db.appts.push(r); return r; };
  for (let i = 0; i < 4; i++) mk({ name: "Kohne Adam", phone: "050 200 00 05", date: L.bakuToday(-100 - i * 30) });
  mk({ name: "Kohne Adam", phone: "050 200 00 05", date: L.bakuToday(-5), created_at: past });
  mk({ name: "Iki Nomre", phone: "050 123 45 67 / 055 765 43 21", date: L.bakuToday(-6) });
  mk({ name: "Aynur", phone: "050 300 00 01", date: L.bakuToday(-7) });
  const ay2 = mk({ name: "Aynurr", phone: "050 300 00 01", date: L.bakuToday(-8) });
  mk({ name: "Samir", phone: "050 300 00 02", date: L.bakuToday(-9) });
  mk({ name: "Samirr", phone: "050 300 00 02", date: L.bakuToday(-10) });
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-18T09:00:00Z", failRpc: { ruqya_hist_visits: 100000 },
    init: [() => { window.__c = []; window.RuqyaApp = { setWidgetData: () => {}, setLook: () => {}, version: () => 6, importContacts: (j) => { window.__c.push(j); return true; } }; }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    // 1)
    const left0 = s.ctl.failRpc.ruqya_hist_visits;
    await p.click('#plist .prow:has-text("Kohne Adam") [data-act="patient"]'); await p.waitForTimeout(3000);
    const calls = left0 - s.ctl.failRpc.ruqya_hist_visits;
    const card = await p.$eval("#sheet", (e) => e.innerText);
    check(calls >= 1 && calls <= 2, "1) a failed read of the old visits is not repeated in a loop: " + calls + " requests in 3 s");
    check(/yükləmək olmadı/.test(card), "1) the card says the old visits did not load");
    s.ctl.failRpc.ruqya_hist_visits = 0;
    await p.waitForTimeout(21000);
    const card2 = await p.$eval("#sheet", (e) => e.innerText);
    check(!/yükləmək olmadı/.test(card2) && (card2.match(/Mütəxəssis/g) || []).length >= 5, "1) the card tries again by itself and shows the old visits");
    // 4)
    check(/Yazdı: Nurlana, \d+ \S+ 2025/.test(card2), "4) «Yazdı» of a booking written last year has the year: " + (card2.match(/Yazdı: [^\n]*/g) || []).join(" / "));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    // 2)
    await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(900); await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(500);
    const rows = JSON.parse((await p.evaluate(() => window.__c[window.__c.length - 1])) || "[]");
    const two = rows.find((r) => r[0] === "Iki Nomre");
    check(two && two[1] === "050 123 45 67", "2) a contact gets the first number only: " + JSON.stringify(two));
    // 3)
    await p.click('[data-act="dups"]'); await p.waitForTimeout(600);
    const btn = '#sheet .dupg:has-text("Samir") [data-act="dup-keep"]';
    await p.locator(btn).first().click(); await p.waitForTimeout(300);
    // another admin merges «Aynur» meanwhile: the group disappears from the list under the open window
    const before = Object.assign({}, ay2); ay2.name = "Aynur"; ay2.updated_at = new Date().toISOString();
    s.ctl.rt("UPDATE", "appts", ay2, before); await p.waitForTimeout(1500);
    s.ctl.merged = 0;
    await p.locator(btn).first().click().catch(() => {}); await p.waitForTimeout(1500);
    check(s.ctl.merged === 1 && s.db.appts.filter((r) => /^Samir/.test(r.name)).every((r) => r.name === s.db.appts.find((x) => /^Samir/.test(x.name)).name),
      "3) «Bu adı saxla» merges the group it was tapped in after the list changed: merged=" + s.ctl.merged + " " + s.db.appts.filter((r) => /^Samir/.test(r.name)).map((r) => r.name).join(","));
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
