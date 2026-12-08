// 07.12 (owner): «где в приложении увидеть те, у которых не записаны номера» — 64 live bookings had «.», a letter, a name
// or «Nömrə unudub» in the phone field (the booking form takes any text). Pasiyentlər → «Nömrəsiz» (admins only): the
// not-cancelled bookings whose phone has fewer than 7 digits, newest first, with who wrote them; a tap opens the booking
// to fix it; the count is on the button. Later 07.12 (owner: «агенты продаж не видят»): a sales agent sees it too, with
// the bookings he may fix (his own and those an admin let him change); specialists do not see it.
const { open, check, OWNER, AGENT, SPEC, R1, R2, seed, uuid, bakuToday } = require("../lib");
const mk = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(1), time: "12:00", duration: 90, name: "X", phone: "", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, o);
const db0 = () => { const db = seed();
  db.appts.push(mk({ name: "Nöqtəli Pasiyent", phone: "." }), mk({ name: "Ayaz Ad", phone: "Ayaz", date: bakuToday(-2), reader_id: R2, created_by: OWNER }),
    mk({ name: "Ləğv Olunan", phone: ".", status: "cancel", time: "15:00" }), mk({ name: "Yaxşı Nömrə", phone: "050 222 33 44", time: "17:00" }), mk({ name: "Şəhər Nömrəsi", phone: "1234567", time: "18:30" }));
  return db; };
const go = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(600); };
module.exports = async () => {
  {
    const s = await open(OWNER, { db: db0() });
    try {
      const p = s.page; await go(p);
      const chip = p.locator('[data-act="p-sec"][data-id="nophone"]');
      check(await chip.count() === 1, "admin: the «Nömrəsiz» button is there");
      check(/Nömrəsiz/.test(await chip.textContent()) && /\b2\b/.test(await chip.textContent()), "label and count 2: " + await chip.textContent());
      await chip.click(); await p.waitForTimeout(500);
      const t = await p.locator("#plist").textContent();
      check(/Nöqtəli Pasiyent/.test(t) && /Ayaz Ad/.test(t), "both bookings without a number are listed: " + t.slice(0, 300));
      check(!/Ləğv Olunan|Yaxşı Nömrə|Şəhər Nömrəsi/.test(t), "not: cancelled, a real number, a 7-digit number");
      check(/Nurlana/.test(t), "who wrote it is shown");
      check(t.indexOf("Nöqtəli") < t.indexOf("Ayaz Ad"), "newest session first");
      await p.locator('#plist [data-act="view-appt"]').first().click(); await p.waitForTimeout(500);
      check(/Nöqtəli Pasiyent/.test(await p.locator("#sheet").textContent()), "a tap opens the booking");
      await p.reload(); await go(p);
      check(/Nöqtəli/.test(await p.locator("#plist").textContent()), "the section is remembered after a reload");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const s = await open(OWNER, { db: db0(), lang: "ru" });
    try {
      const p = s.page; await go(p);
      check(/Без номера/.test(await p.locator('[data-act="p-sec"][data-id="nophone"]').textContent()), "Russian label");
      await p.click('[data-act="p-sec"][data-id="nophone"]'); await p.waitForTimeout(400);
      const t = await p.locator("#plist").textContent();
      check(!/[əğıöşüç]{0}Mobil nömrə|yazılıb/.test(t) || /номер/.test(t), "Russian hint: " + t.slice(0, 200));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const s = await open(AGENT, { db: db0() });
    try {
      const p = s.page; await go(p);
      const chip = p.locator('[data-act="p-sec"][data-id="nophone"]');
      check(await chip.count() === 1, "a sales agent sees «Nömrəsiz»");
      check(/\b1\b/.test(await chip.textContent()), "count = his own only (1): " + await chip.textContent());
      await chip.click(); await p.waitForTimeout(500);
      const t = await p.locator("#plist").textContent();
      check(/Nöqtəli Pasiyent/.test(t) && !/Ayaz Ad/.test(t), "his booking, not the admin's: " + t.slice(0, 300));
      await p.locator('#plist [data-act="view-appt"]').first().click(); await p.waitForTimeout(500);
      check(/Nöqtəli Pasiyent/.test(await p.locator("#sheet").textContent()), "he opens it to fix the number");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const s = await open(SPEC, { db: db0() });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await p.click('#main .moretabs [data-tab="patients"]'); await p.waitForTimeout(600);   /* 08.12 (queue 7): a specialist's Pasiyentlər is in Ayarlar */
      check(await p.locator('[data-act="p-sec"][data-id="nophone"]').count() === 0, "a specialist does not see it");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
