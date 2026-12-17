// 09.12 20:17 (owner): «надо вернуть приложение в состояние 3 дня назад», except what he keeps (list items 1–12, 17,
// 18, 19, 26, 28, 30). The look, the menu, the form, the calendar and its blocks are those of 06.12 again (the base
// is the version of 08.12 15:43, which already has 1–12: no Kassa, no notices, …). Kept and checked here:
// - 17: the patients' sections in one row that scrolls sideways («Filtr» first);
// - 18: İş qrafiki — Ayarlar → Mütəxəssislər → «Qrafik» (admin); grey outside the hours, «+ 14:00–18:00» windows inside;
//       a booking outside the hours only after a second tap;
// - 19: the whole team = only those who work that day (one with bookings stays);
// - 26: the block says who wrote it («Yazdı: …»);
// - 28: the calendar does not show cancelled sessions (they are in Pasiyentlər → Ləğv olunanlar);
// - 30: an iPhone below iOS 16 gets the light mode.
// And the returned ones: no filter row over the calendar (20), no search button on every screen (22), the 06.12 form (21).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), now = new Date().toISOString();
  const wd = ((new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7) + 1, wdTom = wd % 7 + 1;
  const db = L.seed(); db.appts = [];
  const zid = L.uuid(); db.readers.push({ id: zid, name: "Zeyd", archived: false, created_at: "2026-11-05T00:00:00Z", color: "", price: 0, share: 0 });
  const mk = (rid, time, name, st, by) => db.appts.push({ id: L.uuid(), reader_id: rid, date: t, time, duration: 60, name, phone: "050 444 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: by, created_at: now, updated_at: now });
  mk(L.R1, "13:00", "Gələn Bir", "wait", L.AGENT); mk(L.R2, "14:00", "Ləğv Edən", "cancel", L.AGENT); mk(L.R2, "16:00", "İkinci Gələn", "wait", L.OWNER);
  // Zeyd works only tomorrow and has nothing today: not in today's calendar; İlkin is off today but has a booking: stays
  db.app_settings = [{ id: "work", value: { r: { [zid]: { [wdTom]: ["10:00", "18:00"] }, [L.R2]: { [wdTom]: ["10:00", "18:00"] } } } }];
  const s = await L.open(L.OWNER, { db, clock: t + "T06:30:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    let g = await p.evaluate(() => ({ cols: document.querySelectorAll("#cal .col").length, foot: [...document.querySelectorAll("#cal .cal-foot .fn")].map((e) => e.textContent.trim()),
      evs: [...document.querySelectorAll("#cal .ev")].map((e) => [...e.children].map((x) => x.textContent).join("|")), off: document.querySelectorAll("#cal .offw").length,
      calf: !!document.querySelector("#main .calf"), find: !!document.querySelector('[data-act="find"]') }));
    check(g.cols === 2 && g.foot.join() === "Əli,İlkin", "19: only those who work today, one off but with a booking stays: " + JSON.stringify(g.foot));
    check(g.off === 1, "18: İlkin's day off is grey: " + g.off);
    check(g.evs.length === 2 && !g.evs.some((x) => /Ləğv Edən/.test(x)), "28: no cancelled session in the calendar: " + JSON.stringify(g.evs));
    check(g.evs.some((x) => /Gələn Bir.*Yazdı: Nurlana/.test(x)), "26: the block says who wrote it: " + JSON.stringify(g.evs));
    check(!g.calf && !g.find, "20, 22: no filter row and no search button over the calendar");
    // 18: Əli's schedule from Ayarlar
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
    await p.click('[data-act="work"][data-id="' + L.R1 + '"]'); await p.locator("#wk-on-1").waitFor();
    for (let k = 1; k <= 7; k++) { const on = await p.isChecked("#wk-on-" + k); if (on !== (k === wd)) await p.click("#wk-on-" + k); }
    await p.selectOption("#wk-s-" + wd, "12:00"); await p.selectOption("#wk-e-" + wd, "18:00");
    await p.click('#sheet [data-act="work-save"]'); await p.waitForTimeout(700);
    const ws = (s.db.app_settings || []).find((x) => x.id === "work");
    check(ws && JSON.stringify(ws.value.r[L.R1][wd]) === '["12:00","18:00"]' && ws.value.r[zid], "18: the schedule is saved, the others kept: " + JSON.stringify(ws && ws.value));
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(800);
    g = await p.evaluate(() => ({ off: document.querySelectorAll("#cal .offw").length, free: [...document.querySelectorAll("#cal .freew")].map((e) => e.textContent) }));
    check(g.off >= 3 && g.free.some((x) => /^\+ 14:00–18:00$/.test(x)), "18: grey outside the hours, «+» free windows inside: " + JSON.stringify(g));
    const fw = p.locator("#cal .freew").filter({ hasText: "14:00" }); const bb = await fw.boundingBox();
    await p.mouse.click(bb.x + 20, bb.y + 5); await p.locator("#f-name").waitFor(); await p.waitForTimeout(300);
    const fv = await p.evaluate(() => [document.getElementById("f-time").value, document.getElementById("f-reader").value]);
    check(fv[0] === "14:00" && fv[1] === L.R1, "a tap on «+»: the booking form with the time: " + JSON.stringify(fv));
    // outside the hours: warned first, saved on the second tap
    await p.fill("#f-name", "Gecə Pasiyent"); await p.fill("#f-phone", "050 123 98 76");
    await p.evaluate(() => { const f = document.getElementById("f-time"); f.value = "19:30"; f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400); await p.waitForTimeout(400);   // 18.12 (4): a second tap within 0.6 s is a double tap and is ignored
    const err = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/işləmir/.test(err) && !s.db.appts.some((a) => a.name === "Gecə Pasiyent"), "18: outside the hours — a warning first: " + err);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
    check(s.db.appts.some((a) => a.name === "Gecə Pasiyent" && a.time === "19:30"), "18: saved on the second tap");
    // 17: the patients' sections in one row
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(700);
    const pr = await p.evaluate(() => { const r = document.querySelector("#main .psrow"); if (!r) return null; const b = [...r.children]; return { n: b.length, first: b[0].textContent.trim(), rows: new Set(b.map((x) => Math.round(x.getBoundingClientRect().top))).size }; });
    check(pr && pr.n >= 5 && /^Filtr/.test(pr.first) && pr.rows === 1, "17: the sections in one row, «Filtr» first: " + JSON.stringify(pr));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // 30: an iPhone on iOS 15 gets the light mode
  const ua = [(u) => { Object.defineProperty(navigator, "userAgent", { get: () => u }); }, "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1"];
  const s2 = await L.open(L.OWNER, { db: L.seed(), viewport: { width: 375, height: 667 }, init: ua });
  try {
    const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    check(await p.evaluate(() => document.documentElement.classList.contains("lite")), "30: iOS 15 — the light mode");
  } finally { await s2.close(); }
};
