// 19.12 (c6, round 8): input typed or pasted in unusual forms is tidied before it is saved or searched, and the form
// checks the length rule the server checks.
// 1) a name with Cyrillic «Ә» (looks like «Ə»), a no-break space and a zero-width space; a number copied from WhatsApp
//    (direction marks U+202A/U+202C) with a non-breaking hyphen and an en dash — saved as «Əli Məmmədov» / «+994-50-123-45 67»;
// 2) a number in Arabic-Indic digits is that same number: the «already booked» warning comes (it was a booking with no number);
// 3) the search finds «Əlizadə» by «Әlizadə» (Cyrillic ә) and a number typed in Arabic-Indic digits;
// 4) «Qeydiyyat» takes a number copied from WhatsApp (it said «only digits»);
// 5) a booking longer than 3 hours moved to another time: refused in the form (it was refused by the server after the
//    block was drawn); a 20-minute old booking: its number can be corrected (the form refused any save).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const tm = L.bakuToday(1), past = new Date(Date.now() - 5 * 864e5).toISOString();
  const db = L.seed(); db.appts = [];
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: tm, duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.OWNER, created_at: past, updated_at: past }, o); db.appts.push(r); return r; };
  mk({ time: "09:00", name: "Əlizadə Rauf", phone: "050 222 11 00", date: L.bakuToday(2) });
  const long = mk({ time: "18:00", name: "Uzun Seans", phone: "050 333 44 55", duration: 240 });
  const short = mk({ time: "16:00", name: "Qısa Seans", phone: "050 333 44 5", duration: 20 });
  const s = await L.open(L.OWNER, { db, clock: L.bakuToday() + "T05:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    const setTime = (t) => p.evaluate((t) => { const f = document.getElementById("f-time"); f.value = t; f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true })); }, t);
    const newBooking = async (name, phone, time) => {
      await L.goDay(p, tm); await p.waitForTimeout(300);
      await p.click("#fab"); await p.locator("#f-name").waitFor();
      await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", name); await p.fill("#f-phone", phone); await setTime(time); await p.waitForTimeout(100);
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    };
    // 1)
    await newBooking("\u04D8li\u00a0\u200bMəmmədov  ", "\u202a+994\u201150\u2013123-45\u00a067\u202c", "10:00");
    const r1 = s.db.appts.find((a) => /mm.d/.test(a.name));
    check(r1 && r1.name === "Əli Məmmədov" && r1.phone === "+994-50-123-45 67", "1) name and number saved tidy: " + JSON.stringify(r1 && [r1.name, r1.phone]));
    // 2)
    await newBooking("Başqa Ad", "\u0660\u0665\u0660 \u0661\u0662\u0663 \u0664\u0665 \u0666\u0667", "12:00");
    const e2 = await err();
    check(/Bu nömrəyə artıq qəbul var/.test(e2) && !s.db.appts.some((a) => a.name === "Başqa Ad"), "2) Arabic-Indic digits: the same number, the warning comes: " + e2);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    const r2 = s.db.appts.find((a) => a.name === "Başqa Ad");
    check(r2 && r2.phone === "050 123 45 67", "2) saved in plain digits after the second tap: " + JSON.stringify(r2 && r2.phone));
    // 3)
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    const q = p.locator("#q");
    for (const v of ["\u04D9lizad\u0259", "\u0662\u0662\u0662 \u0661\u0661"]) {
      await q.fill(v); await p.waitForTimeout(600);
      const t = await p.textContent("#plist");
      check(/Əlizadə Rauf/.test(t), "3) the search finds the patient by " + JSON.stringify(v) + ": " + t.slice(0, 120));
    }
    await q.fill(""); await p.waitForTimeout(300);
    // 4)
    await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor();
    await p.fill("#reg-phone", "\u202a+994 55 765 43 21\u202c"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(700);
    const rg = s.db.registrations.find((x) => /7654321$/.test(String(x.phone).replace(/\D/g, "")));
    const re = (await p.locator("#reg-err").isVisible()) ? await p.textContent("#reg-err") : "";
    check(rg && rg.phone === "055 765 43 21", "4) a number copied from WhatsApp is registered: " + JSON.stringify(rg) + " " + re);
    // 5)
    await p.click('#tabs [data-tab="day"]'); await L.goDay(p, tm); await p.waitForTimeout(400);
    s.ctl.log.length = 0;
    await p.click('#cal .ev:has-text("Uzun Seans")'); await p.waitForTimeout(400); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor();
    await setTime("17:00"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
    const e5 = await err();
    check(/3 saata qədər/.test(e5) && !s.ctl.log.some((l) => /^PATCH/.test(l)) && s.db.appts.find((a) => a.id === long.id).time === "18:00", "5) a 4-hour booking moved: said in the form, nothing sent: " + e5);
    await p.click('#sheet [data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
    await p.click('#cal .ev:has-text("Qısa Seans")'); await p.waitForTimeout(400); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor();
    await p.fill("#f-phone", "050 333 44 56"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(s.db.appts.find((a) => a.id === short.id).phone === "050 333 44 56", "5) a 20-minute old booking: its number is corrected: " + await err());
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
