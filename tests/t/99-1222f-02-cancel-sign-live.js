// 22.12 (owner): the 🚫 sign is right at once after a cancel, «Geri qaytar», «Satış edildi», «Geri al», a change on another phone —
// also when the older cancelled bookings are known only to the server (ruqya_patient_marks: cx); no old picture of a day or a tab shows it.
const { open, check, OWNER, AGENT, seed, R1, bakuToday, uuid } = require("../lib");
const now = new Date().toISOString(), T = "Test Pasiyent", F = "050 111 22 33";
const row = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(1), time: "10:00", duration: 60, name: T, phone: F, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
module.exports = async () => {
  const bad = [], run = async (what, extra, opt, fn) => {
    const db = seed(); db.appts = [row({ id: "aaaaaaaa-1111-4111-8111-000000000001", time: "10:00" }), row({ id: "aaaaaaaa-1111-4111-8111-000000000002", time: "13:00" })].concat(extra);
    const s = await open(OWNER, { db, rt: true, ...opt }), p = s.page; if (opt && opt.before) await opt.before(s);
    try { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2200); await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(900);
      const on = () => p.evaluate(() => [...document.querySelectorAll("#cal .ev, #main .card .who")].map((e) => /🚫/.test(e.textContent)));
      const eq = async (step, v) => { const g = await on(); if (!g.length || g.some((x) => x !== v)) bad.push(what + ", " + step + ": " + JSON.stringify(g) + " instead of " + v); };
      const cancel = async (i, then) => { await p.locator("#cal .ev").nth(i).click(); await p.waitForTimeout(450); for (let k = 0; k < 2; k++) { await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(k ? 60 : 700); } if (then) await then(); await p.waitForTimeout(450); };
      await fn({ s, p, eq, cancel, db }); check(!s.errors.length, what + ": " + s.errors.join(" | "));
    } finally { await s.close(); } };
  const c1 = row({ date: bakuToday(-3), status: "cancel" }), oldC = (n) => row({ date: bakuToday(-150 - n), status: "cancel", created_at: bakuToday(-160) + "T05:00:00Z" });
  const undo = async (p) => { await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(120); };
  await run("all loaded", [c1], {}, async ({ p, eq, cancel, s }) => {
    await eq("1 cancel", false);
    await cancel(0, () => eq("the 2nd cancel: at once", true)); await undo(p); await eq("«Geri al»", false);
    await cancel(0); await eq("cancelled again", true);
    // a kept picture: today and back, another tab and back
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(900); const pl = () => p.evaluate(() => /🚫/.test((document.getElementById("plist") || {}).textContent ? document.querySelector("#plist .prow b").textContent : "")); if (!(await pl())) bad.push("patients list: no sign after the 2nd cancel");
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(700); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400); await eq("list", true);
    await p.locator('#main .card.cancel [data-act="status"]').click(); await p.waitForTimeout(100); if (await p.locator('#main .card.cancel').count()) { await p.waitForTimeout(700); await p.locator('#main .card.cancel [data-act="status"]').click(); await p.waitForTimeout(100); } await eq("«Geri qaytar»: at once", false);
    if (await p.evaluate(() => { document.querySelector('#tabs [data-tab="patients"]').click(); return /🚫/.test([...document.querySelectorAll("#plist .prow")].map((e) => e.textContent).join()); })) bad.push("patients list: the old picture with the sign after «Geri qaytar»"); await p.waitForTimeout(500);
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500); await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(500);
    // ✅✅✅ on the cancelled one of 3 days ago: 1 cancel less
    await cancel(0); await eq("cancelled", true); await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400);
    await p.locator("#main .card.cancel .who").click(); await p.waitForTimeout(500); if (!(await p.locator("#sheet .cxal").count())) bad.push("the red line before ✅✅✅");
    await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(100); if (await p.locator("#sheet .cxal").count()) bad.push("the red line stays after «Satış edildi»"); await eq("«Satış edildi»: at once", false);
  });
  // only the server knows the old ones (the history is not loaded on the calendar: ctl.noHist never asked)
  await run("server: 2 old", [oldC(1), oldC(2)], {}, async ({ eq, s }) => { if ((s.ctl.rpc || []).some((f) => /hist/.test(f))) bad.push("the test is wrong: the history was read"); await eq("from the marks only", true); });
  await run("server without cx", [oldC(1), oldC(2)], { before: async (s) => { s.ctl.noCx = true; await s.page.reload(); } }, async ({ eq }) => eq("an older database: nothing, no error", false));
  await run("server: 1 old + 1 loaded", [oldC(1), c1], {}, async ({ p, eq, s, db }) => { await eq("2 together", true);
    // the loaded one is brought back on another phone: 1 left; cancelled again: 2; deleted: 1 — without reading the marks again
    const n0 = (s.ctl.rpc || []).filter((f) => f === "ruqya_patient_marks").length, r = db.appts.find((x) => x.id === c1.id), send = async (type, o) => { if (type === "DELETE") db.appts = db.appts.filter((x) => x.id !== c1.id); else Object.assign(r, o, { updated_at: new Date().toISOString() });
      s.ctl.rt(type, "appts", type === "DELETE" ? null : { ...r }, { id: c1.id }); await p.waitForTimeout(700); };
    await send("UPDATE", { status: "wait" }); await eq("brought back on another phone", false); await send("UPDATE", { status: "cancel" }); await eq("cancelled on another phone", true); await send("DELETE"); await eq("deleted on another phone", false);
    if ((s.ctl.rpc || []).filter((f) => f === "ruqya_patient_marks").length !== n0) bad.push("the marks were read again"); });
  check(!bad.length, bad.join("; "));
};
