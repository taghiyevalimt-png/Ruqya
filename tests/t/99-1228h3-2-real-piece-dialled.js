// 28.12: a field with words is taken when one piece of it is a real number («2 uşaq 050 …», «050 … (2)», «055 / 050 …»), but
// «Zəng», WhatsApp («Təsdiq» too) and the contact went to all its digits together: +20502345678 is somebody in Egypt.
// «0000000000» is no number: not a contact, and its different people are not «one number, other names» to be merged.
const L = require("../lib"), { check } = L;
const N = [["Bir", "2 uşaq 050 234 56 71", "0502345671"], ["İki", "050 234 56 72 (2)", "0502345672"], ["Üç", "055 / 050 234 56 73", "0502345673"], ["Dörd", "0502345674 saat 14:00", "0502345674"],
  ["Beş", "050 234 56 75 / 055 345 67 89", "0502345675"], ["Altı", "+90 532 234 56 78", "+905322345678"], ["Yeddi", "yoldaşı 050 234 56 77", "0502345677"]];
module.exports = async () => {
  const t = L.bakuToday(), db = L.seed(), b = Object.assign({}, db.appts[0], { status: "wait", confirmed: false, duration: 30, created_by: L.OWNER, reader_id: L.R1, date: L.bakuToday(1), follow: 0 }); db.appts = [];
  N.forEach((x, i) => { x.id = L.uuid(); db.appts.push(Object.assign({}, b, { id: x.id, name: x[0], phone: x[1], time: 10 + i + ":00" })); });
  db.appts.push(Object.assign({}, b, { id: L.uuid(), name: "Sıfır Leyla", phone: "0000000000", time: "18:00" }), Object.assign({}, b, { id: L.uuid(), name: "Sıfır Orxan", phone: "0000000000", time: "19:00" }));
  const s = await L.open(L.OWNER, { db, clock: t + "T06:00:00Z", init: [() => { window.__c = []; window.RuqyaApp = { importContacts: (j) => { window.__c.push(j); return true; }, setWidgetData: () => {}, setLook: () => {}, version: () => "t" }; }] });
  try {
    const p = s.page; p.setDefaultTimeout(10000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="conf"]'); await p.waitForTimeout(500);
    for (const x of N) {
      const h = await p.evaluate((id) => { const c = document.querySelector('#plist [data-act="view-appt"][data-id="' + id + '"]').closest(".card"); return [...c.querySelectorAll("a[href]")].map((a) => a.getAttribute("href").split("?")[0]); }, x.id);
      const wa = "https://wa.me/" + (x[2][0] === "+" ? x[2].slice(1) : "994" + x[2].slice(1));
      check(h.length === 3 && h[0] === "tel:" + x[2] && h[1] === wa && h[2] === wa, "«" + x[1] + "»: " + h.join(" "));
    }
    await p.click('[data-act="p-sec"][data-id="all"]'); await p.waitForTimeout(500);
    check(await p.locator('[data-act="dups"]').count() === 0, "different people with «0000000000» are not offered for merging");
    const btn = p.locator('[data-act="contacts-all"]'); await btn.click(); await p.waitForTimeout(700); await btn.click(); await p.waitForTimeout(400);
    const c = JSON.parse(await p.evaluate(() => window.__c[0] || "[]")).map((r) => r[0] + ":" + r[1].replace(/[^\d+]/g, "")).sort();
    check(c.join() === N.map((x) => x[0] + ":" + x[2]).sort().join(), "contacts: " + c.join());
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
