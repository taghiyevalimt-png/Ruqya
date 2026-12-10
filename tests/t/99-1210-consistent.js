// 10.12 13:18 (owner: «ищи то, чего не хватает, чтобы не было противоречий нигде в функциях»). Since 09.12 the
// calendar shows no «Ləğv» and no «Gəlmədi» (owner), but other places still counted them:
// - a «Gəlmədi» stood on the Android widget (and in its day's count);
// - its time was taken: a booking there was stopped with «Vaxt başqa qəbulla üst-üstə düşür» though the place is empty
//   (the «+» windows and «Kim boşdur» already called it free);
// - the number under a day in the date picker counted it;
// - a specialist off that day stayed in the calendar because of a cancelled booking alone (an empty grey column).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), now = new Date().toISOString(), wd = ((new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7) + 1;
  const db = L.seed(); db.appts = [];
  const mk = (rid, time, name, st) => db.appts.push({ id: L.uuid(), reader_id: rid, date: t, time, duration: 60, name, phone: "050 444 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: now, updated_at: now });
  mk(L.R1, "14:00", "Gəlməyən Bir", "noshow"); mk(L.R1, "16:00", "Gələn İki", "wait"); mk(L.R2, "15:00", "Ləğv Üç", "cancel");
  db.app_settings = [{ id: "work", value: { r: { [L.R2]: { [wd % 7 + 1]: ["10:00", "18:00"] } } } }];   // İlkin is off today
  const s = await L.open(L.OWNER, { db, clock: t + "T05:00:00Z", viewport: { width: 390, height: 844 },
    init: [() => { window.__w = []; window.RuqyaApp = { setWidgetData: (j) => window.__w.push(j), setLook: () => {}, version: () => "t" }; }] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const g = await p.evaluate(() => ({ foot: [...document.querySelectorAll("#cal .cal-foot .fn")].map((e) => e.textContent.trim()), evs: [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent) }));
    check(g.foot.join() === "Əli" && g.evs.length === 1, "İlkin (off, only a cancelled booking) is not in the calendar; one block: " + JSON.stringify(g));
    await p.waitForFunction(() => window.__w.length > 0, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
    const w = await p.evaluate((d) => { const j = JSON.parse(window.__w[window.__w.length - 1] || "{}"); return { names: ((j.d || {})[d] || []).map((x) => x[0]), n: (j.n || {})[d] }; }, t);
    check(w.n === 1 && w.names.join() === "Gələn İki", "the widget shows what the calendar shows (no «Gəlmədi»): " + JSON.stringify(w));
    // the date picker counts the same
    await p.click(".daynav .label"); await p.waitForTimeout(500);
    const cnt = await p.evaluate((d) => { const c = document.querySelector('#sheet [data-act="m-pick"][data-d="' + d + '"] i'); return c ? c.textContent : null; }, t);
    check(cnt === "1", "the date picker: 1 under today (the «Gəlmədi» and the «Ləğv» not counted): " + cnt);
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // a booking at the «Gəlmədi»'s time: no clash
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    await p.fill("#f-line", "Yeni Dörd 050 123 45 67 14:00 Əli"); await p.waitForTimeout(200);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
    const err = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(!/üst-üstə/.test(err) && s.db.appts.some((a) => a.name === "Yeni Dörd" && a.time === "14:00"), "a «Gəlmədi» frees its time — saved at 14:00 at once: " + err);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
