// 01.01.2027: an agent's «Hamısını telefon kontaktlarına əlavə et»: his own list (ruqya_my_contacts) was read once a session: a number
// corrected and a patient whose data an admin deleted since then still went into the phone.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), b = db.appts[0], clock = "2027-01-15T06:00:00Z"; db.appts = [];
  const mk = (name, phone, date) => { const r = Object.assign({}, b, { id: L.uuid(), date, time: "10:00", duration: 30, name, phone, status: "wait", created_by: L.AGENT, created_at: date + "T04:00:00+00:00", updated_at: date + "T04:00:00+00:00" }); db.appts.push(r); return r; };
  const x = mk("Sehv Nomre", "050 234 56 11", "2027-01-12"), y = mk("Silinen Adam", "050 234 56 12", "2027-01-12"); mk("Kohne Adam", "050 234 56 13", "2026-08-01");
  const s = await L.open(L.AGENT, { db, clock, init: [() => { window.__c = []; window.RuqyaApp = { importContacts: (j) => { window.__c.push(j); return true; }, setWidgetData: () => {}, version: () => 99 }; }] });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(800);
    await p.click('#tabs [data-tab="patients"]'); const all = p.locator('#plist [data-act="contacts-all"]'); await all.waitFor(); await p.waitForTimeout(500);
    await p.clock.runFor(70000); await p.waitForTimeout(300);
    Object.assign(x, { phone: "050 234 56 21", updated_at: "2027-01-15T06:01:10+00:00" }); Object.assign(y, { name: "Anonim", phone: "", note: "", updated_at: "2027-01-15T06:01:11+00:00" });
    // no live line: what changed is asked each minute
    const seen = () => p.evaluate(() => /56 21/.test(document.querySelector("#plist").textContent) && !/Silinen/.test(document.querySelector("#plist").textContent));
    for (let i = 0; i < 8 && !(await seen()); i++) { await p.clock.runFor(60000); await p.waitForTimeout(500); } check(await seen(), "the list shows both changes");
    await all.click(); await p.waitForFunction(() => { const q = document.querySelector('#plist [data-act="contacts-all"]'); return !!q && !!q.dataset.sure; }); check(/2 nəfər/.test(await all.textContent()), "two patients with a number: " + (await all.textContent()));
    await p.clock.runFor(1000); await all.click(); await p.waitForFunction(() => window.__c.length === 1);
    const got = JSON.parse(await p.evaluate(() => window.__c[0])).map((r) => r[0] + " " + String(r[1]).replace(/\D/g, "")).sort().join("; ");
    check(got === "Kohne Adam 0502345613; Sehv Nomre 0502345621", "only the numbers as they are now: " + got);
    // no answer from the server: the list that is here, as before
    await p.clock.runFor(70000); s.ctl.failRpc = { ruqya_my_contacts: { status: 400, body: { code: "XX000", message: "busy" } } };
    await all.click(); await p.waitForFunction(() => { const q = document.querySelector('#plist [data-act="contacts-all"]'); return !!q && !!q.dataset.sure; });
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
