// 08.12 (owner: «Все 10 пунктов одновременно сделай»; mock-up skipped, no dragging, admin sets the schedule, a booking
// outside it only warns, the patients' sections stay): queue items 2, 3, 4, 5, 6, 7, 8, 34, 35, 36.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), tm = L.bakuToday ? null : null, now = new Date().toISOString();
  const wd = ((new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7) + 1, wdTom = wd % 7 + 1;
  const mkDb = () => {
    const db = L.seed(); db.appts = [];
    const mk = (rid, date, time, name, phone, st, conf) => db.appts.push({ id: L.uuid(), reader_id: rid, date, time, duration: 60, name, phone, price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: conf, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
    mk(L.R1, t, "13:00", "Təsdiqsiz Bir", "050 444 22 33", "wait", false);
    mk(L.R2, t, "14:00", "Ləğv Edən", "050 555 22 33", "cancel", false);
    mk(L.R2, t, "16:00", "Nömrəsiz Biri", "", "wait", true);
    return db;
  };
  // ---- admin: İş qrafiki (2), the team of the day (5), filters and card actions (35), the form (3, 4, 8, 36), search (6)
  {
    const db = mkDb(); db.app_settings = [{ id: "work", value: { r: { [L.R2]: { [wdTom]: ["10:00", "18:00"] } } } }];   // İlkin: not today
    const s = await L.open(L.OWNER, { db, clock: t + "T06:30:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      // İlkin does not work today but has bookings: still shown, all grey
      check(await p.locator("#cal .col").count() === 2 && await p.locator("#cal .offw").count() === 1, "a specialist with bookings stays even on a day off, the day grey");
      // set Əli's schedule in Ayarlar
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400);
      await p.click('[data-act="work"][data-id="' + L.R1 + '"]'); await p.locator("#wk-on-1").waitFor();
      for (let k = 1; k <= 7; k++) { const on = await p.isChecked("#wk-on-" + k); if (on !== (k === wd)) await p.click("#wk-on-" + k); }
      await p.selectOption("#wk-s-" + wd, "12:00"); await p.selectOption("#wk-e-" + wd, "18:00");
      await p.click('#sheet [data-act="work-save"]'); await p.waitForTimeout(700);
      const ws = (s.db.app_settings || []).find((x) => x.id === "work");
      check(ws && ws.value.r[L.R1] && JSON.stringify(ws.value.r[L.R1][wd]) === '["12:00","18:00"]' && Object.keys(ws.value.r[L.R1]).length === 1, "the schedule is saved: " + JSON.stringify(ws && ws.value));
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(700);
      const g = await p.evaluate(() => ({ off: document.querySelectorAll("#cal .offw").length, free: [...document.querySelectorAll("#cal .freew")].map((e) => e.textContent) }));
      check(g.off >= 3 && g.free.some((x) => /^\+ 14:00–18:00$/.test(x)), "grey outside the hours, «+» free windows inside: " + JSON.stringify(g));
      // filters (35)
      check(await p.locator('#main .calf [data-act="calf"][data-f="u"]').count() === 1 && await p.locator('#main .calf [data-act="calf"][data-f="c"]').count() === 1 && await p.locator('#main .calf [data-act="calf"][data-f="n"]').count() === 1, "filters: not confirmed, cancelled, no number");
      await p.click('#main .calf [data-f="c"]'); await p.waitForTimeout(200);
      const op = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => [e.textContent.slice(0, 8), getComputedStyle(e).opacity]));
      check(op.filter((x) => +x[1] > 0.5).length === 1 && op.some((x) => /Ləğv/.test(x[0]) && +x[1] > 0.5), "«Ləğv olunanlar»: only the cancelled one stays bright: " + JSON.stringify(op));
      await p.click('#main .calf [data-f="c"]'); await p.waitForTimeout(200);
      // the card: Zəng · WhatsApp · Təsdiq · Ləğv et in one row at the top
      await p.click("#cal >> text=Təsdiqsiz Bir"); await p.waitForTimeout(600);
      const q = await p.evaluate(() => [...document.querySelectorAll("#sheet .qacts .qa")].map((e) => e.dataset.act || (e.getAttribute("href") || "").slice(0, 4)));
      // 09.12 (owner): «Təsdiq» with the written WhatsApp message is back, beside «Təsdiq aldı» (99-1209-confirm-msg.js)
      check(JSON.stringify(q) === '["tel:","http","http","conf","cancel-appt"]', "the card's actions in one row: " + JSON.stringify(q));
      await p.click('#sheet .qacts [data-act="conf"]'); await p.waitForTimeout(500);
      check(s.db.appts.find((a) => a.name === "Təsdiqsiz Bir").confirmed === true, "«Təsdiq aldı» from the row works");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      // a free window: the short form (8), the time under the finger
      const fw = p.locator("#cal .freew").filter({ hasText: "14:00" }); const bb = await fw.boundingBox();
      await p.mouse.click(bb.x + 20, bb.y + 5); await p.locator("#f-sum").waitFor();
      check(await p.isHidden("#f-more") && /Ofis · Ruqya · 1 saat 30 dəq · 14:00, Əli/.test(await p.textContent("#f-sum")), "a tap on «+»: only name and number, the rest in one line: " + await p.textContent("#f-sum"));
      await p.fill("#f-name", "Qısa Forma"); await p.fill("#f-phone", "050 777 88 99"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
      check(s.db.appts.some((a) => a.name === "Qısa Forma" && a.time === "14:00" && a.reader_id === L.R1), "saved from the short form");
      // outside the schedule: warned, saved on the second tap
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      const order = await p.evaluate(() => ["f-line", "f-name", "f-service-x", "f-reader", "f-days", "f-place-x"].map((id) => { const e = id === "f-service-x" ? document.querySelector('input[name="f-service"]') : id === "f-place-x" ? document.querySelector('input[name="f-place"]') : document.getElementById(id); return e ? e.getBoundingClientRect().top + document.getElementById("sheet").scrollTop : -1; }));
      check(order.every((y, i) => y > 0 && (i === 0 || y > order[i - 1])), "the form in the order of the call: line, who, service, whom, when, where: " + order.map(Math.round));
      await p.fill("#f-line", "Gecə Pasiyent 0501239876 19:30 Əli"); await p.waitForTimeout(300);
      const lv = await p.evaluate(() => ["f-name", "f-phone", "f-time", "f-reader", "f-date"].map((id) => document.getElementById(id).value));
      check(lv[0] === "Gecə Pasiyent" && lv[1] === "0501239876" && lv[2] === "19:30" && lv[3] === L_R1() && lv[4] === T(), "one line fills the form: " + JSON.stringify(lv));
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500);
      check(/işləmir/.test(await p.textContent("#f-err")) && !s.db.appts.some((a) => a.name === "Gecə Pasiyent"), "outside the schedule: a warning first: " + await p.textContent("#f-err"));
      await p.waitForTimeout(700); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
      check(s.db.appts.some((a) => a.name === "Gecə Pasiyent" && a.time === "19:30"), "the second tap writes it");
      // day buttons and free times (3)
      await p.click("#fab"); await p.locator("#f-days").waitFor();
      await p.selectOption("#f-reader", L.R1); await p.waitForTimeout(200);
      await p.click('#f-days [data-act="pick-day"] >> nth=1'); await p.waitForTimeout(200);
      check(await p.inputValue("#f-date") === await p.evaluate(() => { const d = new Date(document.getElementById("f-days").children[1].dataset.d); return document.getElementById("f-days").children[1].dataset.d; }), "«Sabah» sets the day");
      check(await p.locator("#f-slots").textContent().then((x) => /işləmir/.test(x)), "Əli does not work tomorrow: said instead of times");
      await p.click('#f-days [data-act="pick-day"] >> nth=0'); await p.waitForTimeout(200);
      const sl = await p.evaluate(() => [...document.querySelectorAll('#f-slots [data-act="pick-time"]')].map((b) => b.dataset.t));
      check(sl.length && sl[0] >= "12:00" && sl.indexOf("14:00") < 0 && sl.every((x) => x <= "16:30"), "today's free times inside the schedule, the taken ones left out: " + sl.join(","));
      await p.click('#f-slots [data-act="pick-time"] >> nth=0'); check(await p.inputValue("#f-time") === sl[0], "a time button sets the time");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
      // search from another screen (6)
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
      await p.click('#top [data-act="find"]'); await p.locator("#fq").waitFor(); await p.fill("#fq", "5552233"); await p.waitForTimeout(400);
      check(/Ləğv Edən/.test(await p.textContent("#fres")), "search by number from Statistika: " + await p.textContent("#fres"));
      await p.click('#fres [data-act="patient"]'); await p.waitForTimeout(600);
      check(/Ləğv Edən/.test(await p.textContent("#sheet")) && !(await p.$("#fq")), "a result opens the patient's card");
      check(!s.errors.length, "admin: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  function L_R1() { return L.R1; } function T() { return t; }
  // ---- an agent: «Bu gün» (34)
  {
    const s = await L.open(L.AGENT, { db: mkDb(), clock: t + "T06:30:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const tabs = await p.evaluate(() => [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => b.dataset.tab).join());
      check(/^today,day,stats,patients,readers/.test(tabs), "agent's bar: Bugün first, then Qəbullar, Statistika (owner 28.11), Pasiyentlər, Ayarlar: " + tabs);
      await p.click('#tabs [data-tab="today"]'); await p.waitForTimeout(500);
      const txt = await p.textContent("#main");
      check(/Təsdiqsiz Bir/.test(txt) && /Ləğv Edən/.test(txt) && !/Nömrəsiz Biri/.test(txt), "Bu gün: to confirm and to call back");

      check(!s.errors.length, "agent: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---- a specialist: opens on «Seanslarım» (7)
  {
    const s = await L.open(L.SPEC, { db: mkDb(), clock: t + "T06:30:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
      const tabs = await p.evaluate(() => [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => b.dataset.tab + (b.getAttribute("aria-current") ? "*" : "")).join());
      check(/^mine\*,day,stats,readers/.test(tabs) && !/patients/.test(tabs), "specialist: opens on Seanslarım; bar Seanslarım · Qəbullar · Statistika · Ayarlar: " + tabs);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await p.click('#main .moretabs [data-tab="patients"]'); await p.waitForTimeout(600);
      check(await p.locator("#q").count() === 1, "Pasiyentlər from Ayarlar");
      await p.click('#tabs [data-tab="mine"]'); await p.waitForTimeout(500);
      check(await p.locator('#main .card [data-act="view-appt"]').count() >= 1 && await p.locator('#main .card a[href^="tel:"]').count() >= 1, "his sessions with a call button");
      check(!s.errors.length, "specialist: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
