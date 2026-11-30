// 30.11 (errors that come later): the server answers at most 1000 rows. An agent's «mine» marks (ruqya_patient_marks)
// and his contacts (ruqya_my_contacts) were read in one answer, so past 1000 own patients (the busiest agent writes ~9
// new ones a day → about March 2027) «Mənim» and «Hamısını kontaktlara» silently lost patients. Now page by page.
// Also: a cancelled booking marked «Satış edildi» counts as a visit for the VIP star, as on the card.
const { open, check, AGENT, seed, uuid, bakuToday, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(), N = +process.env.NN || 1300;
  db.appts = [];
  // written on the day of the visit (not today: «written in the loaded weeks» would bring them in with the author)
  const mk = (name, phone, off, extra) => { const d = bakuToday(off), at = d + "T06:00:00Z";
    db.appts.push(Object.assign({ id: uuid(), reader_id: R1, date: d, time: "10:00", duration: 60, name, phone, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: at, updated_at: at }, extra || {})); };
  // older than the loaded weeks: these come only through the marks / contacts functions
  for (let i = 0; i < N; i++) mk("Pasiyent " + String(i).padStart(4, "0"), "050 " + String(1000000 + i), -100 - (i % 500));
  // one patient (also older): 4 sessions + one cancelled booking marked «Satış edildi» = 5 visits → VIP
  for (let i = 0; i < 4; i++) mk("Vip Xanım", "055 777 66 55", -200 - i * 7);
  mk("Vip Xanım", "055 777 66 55", -90, { status: "cancel", follow: 3 });
  const s = await open(AGENT, { viewport: { width: 390, height: 844 }, db });
  try {
    const p = s.page;
    await p.addInitScript(() => { window.__c = []; window.RuqyaApp = { importContacts: (j) => { window.__c.push(j); return true; }, setWidgetData: () => {}, version: () => 3 }; });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    // «Hamısını kontaktlara»: every own patient (N + the VIP one), not the first 1000
    const btn = p.locator('[data-act="contacts-all"]');
    await btn.click(); await p.waitForTimeout(700); await btn.click(); await p.waitForTimeout(500);
    const all = await p.evaluate(() => (window.__c[0] ? JSON.parse(window.__c[0]) : []).length);
    check(all === N + 1, "all " + (N + 1) + " own patients go to the contacts: " + all);
    // «Mənim»: the count of own patients
    await p.click('[data-act="p-sec"][data-id="mine"]'); await p.waitForTimeout(1200);
    const txt = await p.evaluate(() => document.getElementById("main").textContent);
    const m = txt.match(/Sizin yazdığınız pasiyentlər: (\d+)/);
    check(m && +m[1] === N + 1, "«Mənim» counts all own patients: " + (m ? m[1] : txt.slice(0, 600)));
    // the VIP star of the patient with «Satış edildi»
    const vip = await p.evaluate(() => [...document.querySelectorAll("#plist .prow")].filter((r) => /Vip Xanım/.test(r.textContent)).map((r) => r.innerHTML).join(""));
    check(/vip/i.test(vip), "«Vip Xanım» (4 sessions + «Satış edildi») has the VIP mark: " + vip.slice(0, 300));
    check(s.ctl.rpcPages >= 3, "marks / contacts were read in pages: " + s.ctl.rpcPages);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
