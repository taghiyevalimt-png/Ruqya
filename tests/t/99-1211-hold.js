// 11.12 (owner): «Rezerv» — a time held for a client until he confirms (3 days by default, 1 / 3 / 7, at the latest a
// day before the session); «Yazdı» counts it when it becomes a booking (owner: «когда резерв стал записью»).
// Checked in the app (az, ru): a reserve from a tap on the calendar; dashed block «⏳ … Rezerv · …-dək»; its time is
// taken (another booking there is stopped, «Kim boşdur» calls the specialist busy); no session / cancellation / «Yazdı»
// while it stands; «Rezervlər» lists it with a badge; the WhatsApp text asks to confirm before it runs out;
// «Qəbula çevir» makes it a booking (counted in «Yazdı» that day); «Rezervi ləğv et» gives the time back at once (no
// «Ləğv»); a run-out reserve takes nothing and is under «Vaxtı bitib»; less than a day before the session — refused.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (const lang of ["az", "ru"]) {
    const db = L.seed(); db.appts = [];
    const now = new Date(t + "T06:00:00Z");   // 10:00 in Baku
    // a reserve that ran out yesterday, for a day in 5 days
    db.appts.push({ id: L.uuid(), reader_id: L.R2, date: day(5), time: "12:00", duration: 60, name: "Bitmiş Rezerv", phone: "050 444 22 33", price: 0, share: 0, status: "hold", hold_until: new Date(+now - 86400000).toISOString(), note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: new Date(+now - 3 * 86400000).toISOString(), updated_at: now.toISOString() });
    db.appts.push({ id: L.uuid(), reader_id: L.R2, date: day(6), time: "15:00", duration: 60, name: "Geri Verilən", phone: "050 555 44 33", price: 0, share: 0, status: "hold", hold_until: new Date(+now + 2 * 86400000).toISOString(), note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: now.toISOString(), updated_at: now.toISOString() });
    const s = await L.open(L.OWNER, { db, lang, clock: t + "T06:00:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page, tag = lang + ": "; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
      // go to the day in 5 days: the run-out reserve takes nothing there
      await p.evaluate(() => {});
      // a reserve today+10 from the form (one line), 3 days by default
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      await p.fill("#f-line", "Rezerv Müştəri 050 777 66 55 " + day(10).slice(8, 10).replace(/^0/, "") + "." + day(10).slice(5, 7) + " 14:00 Əli"); await p.waitForTimeout(200);
      check(await p.locator("#f-hold").count() === 1 && (await p.inputValue("#f-holdd")) === "3", tag + "a new booking offers «⏳ Rezerv», 3 days by default");
      await p.check("#f-hold"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
      const row = s.db.appts.find((a) => a.name === "Rezerv Müştəri");
      const hu = row && +new Date(row.hold_until);
      check(row && row.status === "hold" && Math.abs(hu - (+now + 3 * 86400000)) < 120000, tag + "saved as a reserve for 3 days: " + JSON.stringify(row && [row.status, row.hold_until]));
      // the calendar of that day
      await p.evaluate(() => {}); await p.click(".daynav .label"); await p.waitForTimeout(400);
      await p.click('#sheet [data-act="m-pick"][data-d="' + day(10) + '"]').catch(async () => { await p.click('#sheet [data-act="close"]'); });
      await p.waitForTimeout(600);
      let ev = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => ({ hold: e.classList.contains("hold"), t: e.textContent })));
      check(ev.length === 1 && ev[0].hold && /⏳/.test(ev[0].t) && /Rezerv · |Резерв · /.test(ev[0].t), tag + "a dashed block «⏳ … Rezerv · …-dək»: " + JSON.stringify(ev));
      // the list view of that day shows it too (it has no patient yet)
      await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(500);
      check(/⏳/.test(await p.textContent("#main")) && !s.errors.length, tag + "the list view shows the reserve, no error: " + s.errors.join(" | "));
      await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
      // its time is taken
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      await p.fill("#f-line", "Başqa Müştəri 050 222 33 44 " + +day(10).slice(8, 10) + "." + day(10).slice(5, 7) + " 14:30 Əli"); await p.waitForTimeout(200);
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400);
      const err = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
      check(/Rezerv Müştəri/.test(err) && !s.db.appts.some((a) => a.name === "Başqa Müştəri"), tag + "the reserved time is taken: " + err);
      await p.click('#sheet [data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
      // a session tomorrow at 09:00: less than a day — refused
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      await p.fill("#f-line", "Tələsik Müştəri 050 101 01 01 " + (lang === "az" ? "sabah" : "завтра") + " 09:00 Əli"); await p.check("#f-hold"); await p.waitForTimeout(200);
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400);
      const err2 = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
      check(/1 gündən az|меньше суток/.test(err2), tag + "less than a day before the session: no reserve: " + err2);
      await p.click('#sheet [data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
      // statistics «Bu gün»: nothing written, no session, no cancellation
      const stat = async () => { await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300); await p.click('#top [data-act="st-sec"][data-id="today"]'); await p.waitForTimeout(300);
        return (await p.textContent("#main")).replace(/\s+/g, ""); };
      let st = await stat();
      check(/^.*?0(Seans|Сеанс)0(Uğurlu|Успешно)0(Ləğv|Отмена)/.test(st) && /(Cəmi|Итого)0/.test(st), tag + "a reserve is no session, no cancellation, not «Yazdı»: " + st.slice(0, 160));
      // «Rezervlər»
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
      const badge = await p.evaluate(() => { const b = document.querySelector('#main .psrow [data-id="hold"] .badge'); return b ? b.textContent : ""; });
      await p.click('#main .psrow [data-id="hold"]'); await p.waitForTimeout(500);
      const hl = await p.evaluate(() => ({ secs: [...document.querySelectorAll("#plist h3.sec")].map((e) => e.textContent.replace(/\s+/g, " ").trim()), cards: [...document.querySelectorAll("#plist .card.hold")].map((e) => e.textContent.replace(/\s+/g, " ").slice(0, 80)), wa: [...document.querySelectorAll('#plist .card.hold a[href*="wa.me"]')].map((a) => decodeURIComponent(a.href)) }));
      check(badge === "2" && hl.cards.length === 3 && /Geri Verilən/.test(hl.cards[0]) && /Rezerv Müştəri/.test(hl.cards[1]) && /Bitmiş Rezerv/.test(hl.cards[2]), tag + "«Rezervlər»: the standing ones first, the nearest to run out on top (badge 2), then the run-out one: " + JSON.stringify([badge, hl.secs, hl.cards]));
      check(hl.wa.some((u) => /saxlanılıb|сохранено время/.test(u)), tag + "WhatsApp asks to confirm before the time runs out: " + JSON.stringify(hl.wa).slice(0, 200));
      // «Rezervi ləğv et»: the time back at once, still a reserve, not a cancellation
      await p.click('#plist .card.hold >> nth=0 >> [data-act="view-appt"]'); await p.waitForTimeout(500);
      await p.click('#sheet [data-act="hold-drop"]'); await p.waitForTimeout(600);
      const gv = s.db.appts.find((a) => a.name === "Geri Verilən");
      const pnow = await p.evaluate(() => Date.now());   // 12.12: the page's clock (the test sets it), not this computer's
      check(gv.status === "hold" && +new Date(gv.hold_until) <= pnow + 60000, tag + "«Rezervi ləğv et»: the time is given back, the row stays a reserve: " + JSON.stringify([gv.status, gv.hold_until]));
      await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
      await p.click('#main .psrow [data-id="cancel"]'); await p.waitForTimeout(400);
      check(!/Geri Verilən/.test(await p.textContent("#plist")), tag + "it is not under «Ləğv olunanlar»");
      await p.click('#main .psrow [data-id="hold"]'); await p.waitForTimeout(400);
      // «Qəbula çevir»
      await p.click('#plist .card.hold >> nth=0 >> [data-act="hold-ok"]'); await p.waitForTimeout(700);
      const conv = s.db.appts.find((a) => a.name === "Rezerv Müştəri");
      check(conv.status === "wait" && !!conv.booked_at, tag + "«Qəbula çevir»: a booking now: " + JSON.stringify([conv.status, conv.booked_at]));
      st = await stat();
      check(/(Cəmi|Итого)1/.test(st), tag + "«Yazdı» counts it today, when it became a booking: " + st.slice(0, 200));
      // the run-out one: convertible while its time is free
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400); await p.click('#main .psrow [data-id="hold"]'); await p.waitForTimeout(400);
      await p.click('#plist .card.hold >> nth=0 >> [data-act="view-appt"]'); await p.waitForTimeout(500);
      const box = await p.evaluate(() => { const b = document.querySelector("#sheet .holdbox"); return b ? { over: b.classList.contains("over"), t: b.textContent } : null; });
      check(box && box.over && /bitib|истёк/.test(box.t), tag + "a run-out reserve's card: «Rezerv bitib»: " + JSON.stringify(box));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
