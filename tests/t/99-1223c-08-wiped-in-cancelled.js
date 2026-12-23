// «Pasiyentin məlumatını sil» / «Bu adı saxla»: the older cancelled bookings («Ləğv olunanlar», read apart and kept 10 minutes)
// were not read again: the wiped patient still stood there with name, number and a call button; a merged one with the old name.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), t = db.appts[0], P = "055 765 43 21";
  db.appts.push(Object.assign({}, t, { id: L.uuid(), name: "Silinən Pasiyent", phone: P, date: L.bakuToday(-1), time: "14:00", status: "wait" }), Object.assign({}, t, { id: L.uuid(), name: "Silinən Pasiyent", phone: P, date: L.bakuToday(-200), status: "cancel", created_at: "2026-04-01T08:00:00Z" }));
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const list = async (id) => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(200); await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForTimeout(900); return (await p.locator("#main").innerText()).replace(/\s+/g, " "); };
    check(/Silinən/.test(await list("cancel")), "the old cancelled booking is listed first");
    await list("all"); await p.click('#plist [data-act="patient"]:has-text("Silinən")'); const b = p.locator('#sheet [data-act="anon"]'); await b.waitFor(); await b.click(); await p.waitForTimeout(700); await p.locator('#sheet [data-act="anon"]').click(); await p.waitForTimeout(2500);
    check(!JSON.stringify(db.appts).includes("Silinən"), "wiped on the server");
    const x = await list("cancel"); check(!/Silinən|765 43 21/.test(x), "the wiped patient is still in «Ləğv olunanlar»: " + (x.match(/.{12}Silinən.{40}/) || [x.slice(0, 200)])[0]);
  } finally { await s.close(); }
};
