// 22.12: the refusals of «Geri qaytar» (in the booking's card) and «Bərpa et» (in the journal) went to the banner on top of the
// page — under the open window: the button looked dead. The same with the list scrolled down.
const { open, check, OWNER, R1, AGENT, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString(), D = bakuToday(1), id = uuid();
  const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: D, time: "14:00", duration: 90, name: "A", phone: "050 555 66 77", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
  db.appts = [ap({ id, name: "Ləğv", status: "cancel" }), ap({ name: "Tutan", time: "14:30", phone: "055 111 00 00" })];
  for (let i = 0; i < 6; i++) db.appts.push(ap({ name: "N" + i, time: String(8 + i) + ":00", duration: 30, phone: "05533300" + i + "0" }));
  db.audit_log = [{ id: 5, at: now, uid: AGENT, tbl: "appts", op: "DELETE", row_id: uuid(), old: ap({ name: "Silinən" }), new: null }];
  const s = await open(OWNER, { db, failRpc: { ruqya_restore: { status: 400, body: { code: "23505", message: "Bu saat artiq tutulub" } } } });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    const seen = (re) => p.evaluate((src) => { const re = new RegExp(src); return [...document.querySelectorAll("#toast.on,#undo.on,#main .warnbox p,#sheet .err")].some((e) => { if (!re.test(e.textContent)) return false; const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false; if (e.id === "toast") return true; const t = document.elementFromPoint(r.left + 8, r.top + r.height / 2); return !!t && (e.contains(t) || t.contains(e) && t.id !== "overlay"); }); }, re.source);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(200); await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(500);
    const bad = [];
    await p.click('[data-act="view-appt"][data-id="' + id + '"]'); await p.waitForTimeout(500);
    await p.click('#sheet [data-act="status"]'); await p.waitForTimeout(500);
    if (!(await seen(/Geri qaytarmaq olmur/))) bad.push("card");
    await p.keyboard.press("Escape"); await p.waitForTimeout(7500);
    await p.evaluate(() => { document.getElementById("main").scrollTop = 1e5; }); await p.waitForTimeout(200);
    await p.click('#main [data-act="status"][data-id="' + id + '"]'); await p.waitForTimeout(500);
    if (!(await seen(/Geri qaytarmaq olmur/))) bad.push("scrolled list");
    await p.waitForTimeout(7500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(300); await p.click('[data-act="audit"]'); await p.waitForTimeout(700);
    await p.click('#sheet [data-act="restore"]'); await p.waitForTimeout(500);
    if (!(await seen(/Bərpa olmur/))) bad.push("journal");
    check(!bad.length, "the refusal cannot be seen: " + bad.join(", "));
  } finally { await s.close(); }
};
