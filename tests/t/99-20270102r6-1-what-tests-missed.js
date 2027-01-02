// 02.01.2027 (round 10): small changes of the code put in on purpose that no test noticed. All on one screen of an admin, the clock pinned (Wednesday 14:00):
//  1 drafts: older than two days is not offered; a draft of an edit differing from the booking only in its place or only in its length is (an equal one is not)
//  2 «Təsdiq»: only today's and tomorrow's bookings still ahead — not a finished one, not «Satış edildi», not the day after tomorrow
//  3 a break over a finished booking or a «Satış edildi» warns of nothing; over a standing reserve it does
//  4 a «Satış edildi» cancelled again keeps who cancelled it and when; ✅✅✅ on a «Gəlmədi» is no sale: it stays in «Ləğv olunanlar»
//  5 «Geri qaytar» into a time taken since is refused on the screen, nothing is sent
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), now = +new Date("2027-01-06T10:00:00Z"), D = 864e5, d = (n) => new Date(now + n * D).toISOString().slice(0, 10), A = L.R1, B = L.R2;
  const row = (name, date, time, o) => { const r = Object.assign({ id: L.uuid(), reader_id: A, date, time, duration: 60, name, phone: "050 2" + (10 + db.appts.length) + " 33 44", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Masaj", confirmed: false, place: "ofis", follow: 0, hold_until: null, cancelled_by: null, cancelled_at: null, created_by: L.AGENT, created_at: "2027-01-04T08:00:00Z", updated_at: "2027-01-04T08:00:00Z" }, o); db.appts.push(r); return r; };
  db.appts = [];
  row("Bitmiş", d(0), "12:00"); const eve = row("Axşam", d(0), "18:00"), tom = row("Sabahkı", d(1), "10:00"), far = row("Birigün", d(2), "10:00");
  const gone = { status: "cancel", cancelled_by: L.AGENT, cancelled_at: "2027-01-05T09:30:00Z" };
  const sold = row("Satılmış", d(0), "20:00", { ...gone, follow: 3 }), nos = row("Gəlməyən", d(-1), "15:00", { ...gone, status: "noshow", follow: 2 });
  row("Rezervli", d(1), "12:00", { status: "hold", hold_until: new Date(now + 20 * 3600e3).toISOString() });
  const back = row("Qayıdan", d(3), "16:00", { ...gone, reader_id: B }); row("Yerini Tutan", d(3), "16:30", { reader_id: B });
  const dr = (k, a, age, o) => ({ k, u: L.OWNER, t: now - age * D, id: a.id, orig: null, nid: null, r: 0, h: 0, w: 0, v: Object.assign({ place: "ofis", service: "Masaj", readerId: A, dur: "60", date: a.date, time: a.time, name: a.name, phone: a.phone, note: "", hold: "" }, o) });
  const drafts = [dr("k1", eve, 0.1, { place: "onlayn" }), dr("k2", tom, 1.9, { dur: "90" }), dr("k3", far, 0.1, {}), { ...dr("k4", far, 2.1, { name: "Çox Köhnə" }), id: null }];
  const s = await L.open(L.OWNER, { db, clock: now, init: [(x) => { if (!sessionStorage.getItem("dr")) { sessionStorage.setItem("dr", "1"); localStorage.setItem("ruqya.draft.v1", x); localStorage.setItem("ruqya.view", "grid"); } }, JSON.stringify(drafts)] }), p = s.page, bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  p.setDefaultTimeout(20000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.locator("#cal .ev").first().waitFor(); await p.clock.runFor(1500);
    const tap = async (q) => { await p.locator(q).first().click(); await p.clock.runFor(900); }, view = async (id, day) => { await p.evaluate((x) => window.ruqyaOpen(x), day); await p.clock.runFor(900); await tap('#cal [data-act="view-appt"][data-id="' + id + '"]'); await p.locator("#sheet .detail").waitFor(); };
    // 1
    const box = (await p.locator(".draftbox p").allTextContents()).join(" | ");
    ok(/Axşam/.test(box), "1 another place is offered: " + box); ok(/Sabahkı/.test(box), "1 another length is offered: " + box); ok(!/Birigün/.test(box), "1 the same as the booking: not offered"); ok(!/Çox Köhnə/.test(box), "1 older than two days: not offered");
    for (let i = await p.locator(".draftbox").count(); i > 0; i--) await tap('.draftbox [data-act="draft-drop"]');
    // 3
    const brk = async (day, h) => { await tap('#main [data-act="new-break"]'); await p.fill("#b-title", "Namaz"); await p.fill("#b-date", day); await p.fill("#b-start", h + ":00"); await p.fill("#b-end", +h + 1 + ":00"); if (await p.getAttribute('#sheet [data-act="b-who"][data-id="' + A + '"]', "aria-pressed") !== "true") await tap('#sheet [data-act="b-who"][data-id="' + A + '"]'); const n = db.breaks.length; await tap('#sheet [data-act="save-break"]');
      const e = await p.evaluate(() => { const x = document.getElementById("b-err"); return x && !x.hidden ? x.textContent : ""; }); if (e) await tap('#sheet [data-act="close"]'); await p.waitForTimeout(150); return { e, n: db.breaks.length - n }; };
    await tap('#tabs [data-tab="readers"]'); await tap('#top [data-act="set-sec"][data-id="breaks"]');
    for (const [day, h, w, what] of [[d(0), "12", 0, "a finished booking"], [d(0), "20", 0, "a «Satış edildi»"], [d(1), "12", 1, "a standing reserve"], [d(1), "10", 1, "a booking ahead"]]) { const r = await brk(day, h); ok(w ? /artıq 1 qəbul/.test(r.e) && !r.n : !r.e && r.n === 1, "3 a break over " + what + ": «" + r.e + "», written " + r.n); }
    // 2
    await tap('#tabs [data-tab="patients"]'); await tap('#main [data-act="p-sec"][data-id="conf"]'); const list = async () => (await p.locator("#plist .who b").allTextContents()).map((x) => x.replace(/[^A-Za-zƏəĞğİıÖöŞşÜüÇç ]/g, "").trim()).sort().join(",");
    ok(await list() === ["Axşam", "Sabahkı"].sort().join(","), "2 «Təsdiq» shows exactly the two still ahead: " + await list());
    // 4
    await view(sold.id, d(0)); await tap('#sheet [data-act="cancel-appt"]'); await tap('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(200); ok(sold.status === "cancel" && sold.follow === 0, "4 cancelled again: " + sold.status + " " + sold.follow);
    await tap('#tabs [data-tab="patients"]'); await tap('#main [data-act="p-sec"][data-id="cancel"]'); const who = await p.locator('#plist .card:has([data-id="' + sold.id + '"]) .cxwho').textContent(); ok(/Nurlana, 5 yanvar, 13:30/.test(who), "4 who cancelled it, and when, stay: " + who);
    await tap('#plist [data-act="view-appt"][data-id="' + nos.id + '"]'); await tap('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(200); ok(nos.follow === 3, "4 ✅✅✅ is on: " + nos.follow); await tap('#sheet [data-act="close"]'); ok(/Gəlməyən/.test(await list()), "4 a «Gəlmədi» with ✅✅✅ stays in the list: " + await list());
    // 5
    await tap('#plist [data-act="status"][data-id="' + back.id + '"]'); await p.waitForTimeout(200); const say = await p.evaluate(() => document.body.innerText);
    ok(/Geri qaytarmaq olmur/.test(say) && /Yerini Tutan, 16:30/.test(say), "5 it says by whom the time is taken"); ok(!s.ctl.log.some((x) => /^PATCH /.test(x) && x.includes(back.id)) && back.status === "cancel", "5 nothing is sent");
    ok(!s.errors.length, "page errors: " + s.errors.join(" | ")); check(!bad.length, bad.join("\n"));
  } finally { await s.close(); }
};
