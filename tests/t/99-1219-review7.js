// 19.12 (round 8, c2): review of round 7 (46c46db). «Geri al» of a cancel / of a reserve given back works on the row as
// it is now (round 7). But a change made on another phone in those 5 s that has not reached this phone yet (slow live
// line) was overwritten on the server by the undo: a «Gəlmədi» set there became «gözləyir» again; a reserve extended
// there was cut back to its old end. The undo now changes the row only if it is still as this phone left it
// (status «cancel» / a reserve already given back); otherwise «not saved» and the list is read again.
// Also: the logo hand-over works without paint timing (old WebView), and the new error texts have Russian.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const today = L.bakuToday(0), T0 = today + "T06:00:00Z";   // 10:00 in Baku
  const iso = (ms) => new Date(ms).toISOString(), t0 = Date.parse(T0), D = 864e5;
  const db = L.seed(); db.appts = [];
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: today, time: "15:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", name: "X", phone: "050 400 00 01", created_by: L.AGENT, created_at: iso(t0 - 3 * D), updated_at: iso(t0 - 3 * D) }, o); db.appts.push(r); return r; };
  const X = mk({ name: "Ləğv Adam" }), Y = mk({ name: "Qaytar Adam", time: "17:00", phone: "050 400 00 02" });
  const H = mk({ name: "Rezerv Adam", date: L.bakuToday(5), time: "12:00", phone: "050 400 00 03", status: "hold", hold_until: iso(t0 + 2 * D) });
  const phones = [];
  const hooks = { after(type, t, rec, oldr) { for (const ph of phones) if (ph.ctl.rt) { try { ph.ctl.rt(type, t, rec, oldr); } catch (e) {} } } };   // this phone's own changes come back by the live line
  const real0 = Date.now(), pnow = () => +new Date(T0) + (Date.now() - real0);   // 22.12: the page's clock (T0, 10:00 Baku), not the real one: before 10:00 the test failed
  const A = await L.open(L.OWNER, { db, rt: true, hooks, clock: T0, lang: "az", init: [() => { try { delete window.PerformancePaintTiming; } catch (e) {} }, null] });
  phones.push(A);
  const p = A.page;
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 });
    // 0) without paint timing (Chrome < 60, iOS < 14.5) the logo still goes away and the app opens
    await p.waitForFunction(() => !document.getElementById("splash") && /\bready\b/.test(document.documentElement.className), null, { timeout: 5000 });
    const shut = async () => { for (let i = 0; i < 4; i++) { const on = await p.evaluate(() => { const b = document.querySelector('#sheet [data-act="close"]'), o = document.getElementById("overlay"); if (b && o && !o.hidden) { b.click(); return true; } return false; }); if (!on) return; await p.waitForTimeout(400); } };
    const view = async (r) => { await shut(); await L.goDay(p, r.date); await p.waitForTimeout(300); await p.click('#cal .ev[data-id="' + r.id + '"]'); await p.locator("#sheet .detail").waitFor(); };
    const row = (r) => A.db.appts.find((x) => x.id === r.id);
    // 1) cancel → (another phone, not yet seen here: «Gəlmədi») → «Geri al»: the other phone's «Gəlmədi» stays
    await view(X); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(900);
    check(row(X).status === "cancel", "1) the cancel reached the server");
    Object.assign(row(X), { status: "noshow", updated_at: iso(Date.now() + 1000) });   // no live message to this phone
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(1200);
    check(row(X).status === "noshow", "1) «Geri al» overwrote another phone's newer «Gəlmədi»: " + row(X).status);
    // 2) the ordinary «Geri al» of a cancel still works
    await view(Y); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(900);
    check(row(Y).status === "cancel", "2) cancelled");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(900);
    check(row(Y).status === "wait", "2) «Geri al» of a cancel works: " + row(Y).status);
    const yb = await p.evaluate((id) => (document.querySelector('#cal .ev[data-id="' + id + '"]') || {}).className || "none", Y.id);
    check(!/cancel/.test(yb), "2) the block is back: " + yb);
    // 3) reserve given back → (another phone extends it, not yet seen here) → «Geri al»: the extension stays
    await view(H); await p.click('#sheet [data-act="hold-drop"]'); await p.waitForTimeout(900); await shut();
    check(Date.parse(row(H).hold_until) <= pnow() + 1000, "3) the reserve was given back on the server");
    const ext = iso(t0 + 4 * D); Object.assign(row(H), { hold_until: ext, updated_at: iso(Date.now() + 1000) });
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(1200);
    check(row(H).hold_until === ext, "3) «Geri al» cut back another phone's extension of the reserve: " + row(H).hold_until);
    // 4) the ordinary «Geri al» of a reserve given back still works
    await view(H); await p.waitForTimeout(300);
    Object.assign(row(H), { hold_until: iso(t0 + 2 * D) });   // put it back as at the start (and tell this phone)
    hooks.after("UPDATE", "appts", Object.assign({}, row(H)), { id: H.id }); await p.waitForTimeout(600);
    await view(H); await p.click('#sheet [data-act="hold-drop"]'); await p.waitForTimeout(900); await shut();
    check(Date.parse(row(H).hold_until) <= pnow() + 1000, "4) given back");
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(900);
    check(Date.parse(row(H).hold_until) > pnow() + 60000, "4) «Geri al» of a reserve works: " + row(H).hold_until);
    check(!A.errors.length, "page errors: " + A.errors.join(" | "));
  } finally { await A.close(); }
};
