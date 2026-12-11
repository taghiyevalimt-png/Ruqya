// 12.12 (bug hunt): «Rezerv» in the lists around it.
// 1) the search in «Rezervlər» showed every reserve (a string went where a prepared query was expected);
// 2) «Vaxtı bitib» counted 14 days from the SESSION's day: a reserve for a day months ahead that ran out stayed listed for
//    months, and one whose session had passed could still be «converted» — now: ran out in the last 14 days, session ahead;
// 3) the Android widget did not show a standing reserve (the calendar does) — now with ⏳ before the name;
// 4) «Qayıtmayanlar» offered «we are waiting for you» to a client who has a standing reserve;
// 5) «Nömrəsiz» did not list a standing reserve without a number (it is confirmed by phone);
// 6) a standing reserve moved into a break was not stopped (a booking is);
// 7) the date picker did not count a standing reserve was not stopped (a booking is).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const now = +new Date(t + "T06:00:00Z"), iso = (ms) => new Date(ms).toISOString();
  const db = L.seed(); db.appts = [];
  const row = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R2, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.OWNER, created_at: iso(now - 864e5), updated_at: iso(now - 864e5) }, o));
  row({ date: day(5), time: "11:00", name: "Ayan Rezerv", phone: "050 111 22 33", status: "hold", hold_until: iso(now + 2 * 864e5) });
  row({ date: day(6), time: "12:00", name: "Bahar Rezerv", phone: "050 222 33 44", status: "hold", hold_until: iso(now + 3 * 864e5) });
  row({ date: day(90), time: "12:00", name: "Mart Bitmiş", phone: "050 333 44 55", status: "hold", hold_until: iso(now - 20 * 864e5) });   // ran out 20 days ago
  row({ date: day(-3), time: "12:00", name: "Keçmiş Bitmiş", phone: "050 444 55 66", status: "hold", hold_until: iso(now - 5 * 864e5) });   // its day is past
  row({ date: day(40), time: "12:00", name: "Təzə Bitmiş", phone: "050 555 66 77", status: "hold", hold_until: iso(now - 2 * 864e5) });   // ran out 2 days ago
  row({ date: day(7), time: "10:00", name: "Nömrəsiz Rezerv", phone: "", status: "hold", hold_until: iso(now + 3 * 864e5) });
  // came 4 months ago, nothing booked — but a standing reserve ahead
  row({ date: day(-120), time: "10:00", name: "Qayıdan Rezerv", phone: "050 777 88 99", status: "wait", created_at: iso(now - 125 * 864e5) });
  row({ date: day(8), time: "10:00", name: "Qayıdan Rezerv", phone: "050 777 88 99", status: "hold", hold_until: iso(now + 2 * 864e5) });
  db.breaks.push({ id: L.uuid(), title: "Nahar", start_time: "13:00", end_time: "14:00", reader_id: null, created_at: iso(now) });
  const s = await L.open(L.OWNER, { db, clock: t + "T06:00:00Z", viewport: { width: 390, height: 844 },
    init: [() => { window.__w = []; window.RuqyaApp = { setWidgetData: (j) => window.__w.push(j), setLook: () => {}, version: () => "t" }; }] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 3) the widget
    await p.waitForFunction(() => window.__w.length > 0, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
    const w = await p.evaluate((d) => { const j = JSON.parse(window.__w[window.__w.length - 1] || "{}"); return ((j.d || {})[d] || []).map((x) => x[0]); }, day(5));
    check(w.join() === "⏳ Ayan Rezerv", "the widget shows a standing reserve, as the calendar: " + JSON.stringify(w));
    const w2 = await p.evaluate((d) => { const j = JSON.parse(window.__w[window.__w.length - 1] || "{}"); return ((j.d || {})[d] || []).length; }, day(40));
    check(w2 === 0, "a run-out reserve is not on the widget");
    // 7) the date picker counts the reserve's block (as the calendar draws it)
    await L.goDay(p, day(5)); await p.waitForTimeout(300);
    await p.click(".daynav .label"); await p.waitForTimeout(500);
    const cnt = await p.evaluate((d) => { const c = document.querySelector('#sheet [data-act="m-pick"][data-d="' + d + '"] i'); return c ? c.textContent : null; }, day(5));
    check(cnt === "1", "the date picker counts a standing reserve: " + cnt);
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // 2) the list
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
    await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
    const names = () => p.evaluate(() => [...document.querySelectorAll("#plist .card.hold b")].map((b) => b.textContent.replace("⏳ ", "").trim()));
    const all = await names();
    check(all.includes("Təzə Bitmiş") && !all.includes("Mart Bitmiş") && !all.includes("Keçmiş Bitmiş") && all.includes("Ayan Rezerv"), "«Vaxtı bitib»: ran out in the last 14 days, the session ahead: " + JSON.stringify(all));
    // 1) the search
    const q = p.locator('#q');
    await q.fill("Bahar"); await p.waitForTimeout(500);
    const one = await names();
    check(one.join() === "Bahar Rezerv", "the search in «Rezervlər» finds the one: " + JSON.stringify(one));
    await q.fill("222 33"); await p.waitForTimeout(500);
    check((await names()).join() === "Bahar Rezerv", "and by number");
    await q.fill("Yoxdur Belə"); await p.waitForTimeout(500);
    check(/Heç kim tapılmadı/.test(await p.textContent("#plist")), "nothing found: said so (not «no reserves»)");
    await q.fill(""); await p.waitForTimeout(400);
    // 4) «Qayıtmayanlar»
    await p.click('[data-act="p-sec"][data-id="lost"]'); await p.waitForTimeout(400);
    check(!/Qayıdan Rezerv/.test(await p.textContent("#plist")), "a client with a standing reserve is not in «Qayıtmayanlar»");
    // 5) «Nömrəsiz»
    const np = p.locator('[data-act="p-sec"][data-id="nophone"]');
    if (await np.count()) { await np.click(); await p.waitForTimeout(400); check(/Nömrəsiz Rezerv/.test(await p.textContent("#plist")), "«Nömrəsiz» lists a standing reserve without a number"); }
    else check(false, "no «Nömrəsiz» section shown");
    // 6) moving a reserve into the break
    await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
    await p.click('#plist .card.hold:has-text("Ayan Rezerv") [data-act="view-appt"]'); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(400);
    await p.fill("#f-time", "13:00"); await p.dispatchEvent("#f-time", "change"); await p.waitForTimeout(100);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(600);
    const e6 = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/fasilə/i.test(e6) && s.db.appts.find((a) => a.name === "Ayan Rezerv").time.slice(0, 5) === "11:00", "a reserve moved into the break is stopped: " + e6);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
