// 28.12 (check after the update): the refusal of a number that is not real is seen and true.
//  1) the form put the cursor into the number: the phone keyboard opened by it covered the red message (nothing seemed to
//     happen); 2) a booking with an old «N» deleted meanwhile on another phone: «already deleted», not «not a real number»;
//  3) a run-out reserve whose time is taken: it cannot be moved, so the advice is a new booking; 4) «write the number first,
//     then «Qəbula çevir»» stays long enough to be read (it went after 2.2 s).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (const lang of ["az", "ru"]) {
    const tag = lang + ": ", db = L.seed(), b = Object.assign({}, db.appts[0], { created_by: L.AGENT, status: "wait", duration: 60, note: "" }); db.appts.length = 0;
    const now = +new Date(t + "T06:00:00Z"), iso = (ms) => new Date(ms).toISOString();
    const old = Object.assign({}, b, { id: L.uuid(), name: "Köhnə", phone: "N", date: day(4), time: "09:00" });
    const over = Object.assign({}, b, { id: L.uuid(), name: "Bitmiş Rezerv", phone: "050 234 56 71", date: day(5), time: "09:00", status: "hold", hold_until: iso(now - 864e5) });
    const taken = Object.assign({}, b, { id: L.uuid(), name: "Yerinə Yazılan", phone: "050 234 56 72", date: day(5), time: "09:00" });
    const k = Object.assign({}, b, { id: L.uuid(), name: "Rezerv K", phone: "K", date: day(6), time: "09:00", status: "hold", hold_until: iso(now + 2 * 864e5) });
    db.appts.push(old, over, taken, k);
    const s = await L.open(L.AGENT, { db, lang, clock: t + "T06:00:00Z", viewport: { width: 412, height: 860 }, touch: true, rt: true });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
      const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
      const fake = lang === "az" ? /əsl nömrəyə oxşamır/ : /не похоже на настоящий номер/;
      // 1) an active field on a phone = an open keyboard (the page gets shorter)
      await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.waitForTimeout(700);
      await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Yeni"); await p.fill("#f-phone", "N"); await p.fill("#f-date", day(3)); await p.fill("#f-time", "14:00");
      await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(500);
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(100);
      if (await p.evaluate(() => /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) await p.setViewportSize({ width: 412, height: 520 });
      await p.waitForTimeout(600);
      const seen = await p.evaluate(() => { const e = document.getElementById("f-err"), r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + 20, r.top + r.height / 2); return { h: innerHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), on: x === e }; });
      check(fake.test(await err()) && seen.on && seen.top >= 0 && seen.bottom <= seen.h, tag + "the red message is on the screen: " + JSON.stringify(seen));
      await p.setViewportSize({ width: 412, height: 860 });
      check(await p.inputValue("#f-phone") === "N" && await p.inputValue("#f-name") === "Yeni", tag + "what was typed stays");
      await p.fill("#f-phone", "050 234 56 78"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(600);
      check(s.db.appts.some((a) => a.name === "Yeni"), tag + "saved with a real number: " + await err());
      const hold = async (id) => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400); await p.locator('[data-act="hold-ok"][data-id="' + id + '"]').first().click(); await p.waitForTimeout(300); };
      const toast = () => p.evaluate(() => { const e = document.getElementById("toast"); return e && e.className === "on" ? e.textContent : ""; });
      // 4)
      await hold(k.id); await p.waitForTimeout(2700);
      check((lang === "az" ? /əsl nömrəsini yazın/ : /настоящий номер/).test(await toast()), tag + "the advice is still there after 3 s: " + await toast());
      // 3)
      await hold(over.id); const m = await toast();
      check(/Yerinə Yazılan/.test(m) && (lang === "az" ? /yeni qəbul yazın/ : /новую запись/).test(m), tag + "a run-out reserve on a taken time — write a new booking: " + m);
      check(s.db.appts.find((a) => a.id === over.id).status === "hold", tag + "it stays a reserve");
      // 2)
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      await p.click('[data-act="shift"][data-n="1"]'); await p.waitForTimeout(600);
      await p.locator('[data-act="view-appt"][data-id="' + old.id + '"]').first().click(); await p.waitForTimeout(400); await p.locator('#sheet [data-act="edit-appt"]').first().click(); await p.locator("#f-phone").waitFor(); await p.waitForTimeout(600);
      s.db.appts.splice(s.db.appts.findIndex((a) => a.id === old.id), 1);
      s.ctl.rt("DELETE", "appts", {}, { id: old.id }); await p.waitForTimeout(700);
      await p.fill("#f-note", "x"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500);
      const e2 = await p.locator("#f-err").count() ? await err() : "", body = await p.textContent("body");
      check(!fake.test(e2) && (lang === "az" ? /artıq silinib/ : /уже удален/).test(body), tag + "a deleted booking is said to be deleted: " + e2);
      check(!s.errors.length, tag + "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
