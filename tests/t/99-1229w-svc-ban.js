// 29.12 (owner): «чтобы Рухане, Агшину и Гюнель не могли выбрать услугу рукья … невозможно было выбрать дефолтное рукья … система сама
// должна запрещать». A specialist with a banned service (app_settings «svc_ban»): the form does not offer it by any way (choice of the
// specialist before or after the service, a tap on the calendar, one line, «Dəyiş», draft, free times), nor the settings; the others as before.
const L = require("../lib"), { open, check, OWNER, AGENT, seed, R1, R2, bakuToday, uuid } = L;
module.exports = async () => {
  const t = bakuToday(), clock = t + "T06:00:00Z", RU = uuid(), GU = uuid(), db = seed(); db.appts = [];
  const rd = db.readers[0]; db.readers.push({ ...rd, id: RU, name: "Ruhanə" }, { ...rd, id: GU, name: "Dr. Günel" });
  db.app_settings = [{ id: "presets", value: { svc: { Ruqya: [90, null], Masaj: [60, null] }, rsvc: { [R1]: "Ruqya", [RU]: "Masaj", [GU]: "Ruqya" }, reader: { [R1]: [90, null], [RU]: [60, null] }, price: null, limit: {} } }, { id: "svc_ban", value: { b: { [RU]: ["Ruqya"], [GU]: ["Ruqya"] } } }];
  db.appts.push({ id: uuid(), reader_id: R2, date: t, time: "20:00", duration: 90, name: "Köçən", phone: "050 234 56 70", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: t + "T04:00:00Z", updated_at: t + "T04:00:00Z" });
  const old = { ...db.appts[0], id: uuid(), reader_id: RU, time: "21:30", name: "Köhnə", phone: "050 234 56 71" }; db.appts.push(old);
  for (const [who, lang, w] of [[AGENT, "az", 360], [OWNER, "ru", 1280]]) {
    const s = await open(who, { db: JSON.parse(JSON.stringify(db)), lang, clock, viewport: { width: w, height: 800 } }), p = s.page;
    try {
      p.setDefaultTimeout(9000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const st = () => p.evaluate(() => { const l = [...document.querySelectorAll('input[name="f-service"]')], h = document.getElementById("f-svcban"); return { see: l.filter((e) => e.parentNode.offsetWidth && !e.disabled).map((e) => e.value).join(), on: (l.find((e) => e.checked) || {}).value, dur: document.getElementById("f-dur").value, hint: h.hidden ? "" : h.textContent }; });
      const is = async (what, on, dur, ban) => { const x = await st(); check(x.on === on && (!dur || x.dur === String(dur)), who === AGENT ? what + ": " + JSON.stringify(x) : "ru " + what + ": " + JSON.stringify(x)); check(/Ruqya/.test(x.see) === !ban, what + ": «Ruqya» " + (ban ? "is offered" : "is not offered") + ": " + x.see); check(!!x.hint === !!ban && (!ban || (lang === "ru" ? /«Рукья» не записывается/ : /«Ruqya» yazılmır/).test(x.hint)), what + ": the hint: " + x.hint); };
      const rdr = (v) => p.selectOption("#f-reader", v), pick = (v) => p.evaluate((v) => { const e = document.querySelector('input[name="f-service"][value="' + v + '"]'); e.scrollIntoView({ block: "center" }); e.parentNode.click(); }, v), fresh = async () => { await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.waitForTimeout(300); }, close = async () => { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500); };
      await fresh(); await is("nobody chosen", "Ruqya", 90, false);
      await rdr(RU); await is("Ruhanə", "Masaj", 60, true); await rdr(R1); await is("back to Əli", "Ruqya", 90, false);
      await pick("Ruqya"); await rdr(RU); await is("Ruqya by hand, then Ruhanə", "Masaj", 60, true); await rdr(GU); await is("Dr. Günel (her own default is banned)", "Hicama", null, true); await rdr(R1); await is("Əli again", "Ruqya", 90, false);
      await pick("Kombo"); await rdr(RU); await is("a service picked by hand stays", "Kombo", null, true);
      await close(); await p.evaluate(() => { const b = document.querySelector('[data-act="draft-drop"]'); if (b) b.click(); }); await p.waitForTimeout(300);
      // one line
      await fresh(); await p.fill("#f-line", "Aysel 050 234 56 78 sabah 14:00 Ruhanə ruqyə"); await p.waitForTimeout(500); await is("one line with «ruqyə»", "Masaj", 60, true);
      check(!/Ruqya|Рукья/.test(await p.textContent("#f-lineinfo")), "the line's summary does not say Ruqya: " + await p.textContent("#f-lineinfo"));
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900); const n = s.db.appts.find((x) => /Aysel/.test(x.name)); check(n && n.reader_id === RU && n.service === "Masaj" && +n.duration === 60, "saved as Masaj: " + JSON.stringify(n && [n.service, n.duration]));
      // «Dəyiş»: given to Ruhanə, and an old «Ruqya» of hers
      const edit = async (name) => { await L.goDay(p, t); await p.waitForTimeout(700); await p.locator("#cal .ev", { hasText: name }).first().click(); await p.waitForTimeout(500); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-reader").waitFor(); await p.waitForTimeout(400); };
      await edit("Köçən"); await is("edit, İlkin", "Ruqya", 90, false); await rdr(RU); await is("edit → Ruhanə", "Masaj", 90, true); await rdr(R2); await is("edit → back", "Ruqya", 90, false); await rdr(RU); await p.fill("#f-time", "17:00"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
      const m = s.db.appts.find((x) => x.name === "Köçən"); check(m.reader_id === RU && m.service === "Masaj" && m.time === "17:00", "moved with Masaj: " + JSON.stringify([m.service, m.time]));
      await edit("Köhnə"); let x = await st(); check(x.on === "Ruqya", "an old one keeps what it has: " + JSON.stringify(x)); await p.fill("#f-note", "qeyd"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900); const o = s.db.appts.find((y) => y.name === "Köhnə"); check(o.note === "qeyd" && o.service === "Ruqya", "… and is saved: " + JSON.stringify([o.note, o.service]));
      // the ban comes while the form is open (another phone, no live line): the server refuses, the text says why, nothing is lost
      if (who === OWNER) { await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500); await p.click('[data-act="presets"]'); await p.waitForTimeout(500);
        const op = await p.evaluate((a) => a.map((r) => [...document.querySelectorAll('[data-rsvc="' + r + '"] option')].map((e) => e.value).join()), [R1, RU, GU]); check(/Ruqya/.test(op[0]) && !/Ruqya/.test(op[1] + op[2]) && /Masaj/.test(op[1]), "the default service in the settings: " + op.join(" | ")); }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // an old app version / a form opened before: the server says no
  const d2 = JSON.parse(JSON.stringify(db)); d2.app_settings.pop(); const s = await open(AGENT, { db: d2, clock }), p = s.page;
  try { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500); await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.selectOption("#f-reader", RU); await p.evaluate(() => document.querySelector('input[name="f-service"][value="Ruqya"]').parentNode.click()); await p.fill("#f-name", "Gec"); await p.fill("#f-phone", "050 234 56 79"); await p.fill("#f-time", "15:00"); s.db.app_settings.push(db.app_settings[1]);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1200); check(!s.db.appts.some((x) => x.name === "Gec"), "refused by the server"); const tx = await p.innerText("body"); check(/Bu mütəxəssisə bu xidməti yazmaq olmaz/.test(tx) && /Geri aç|Yadda saxlanmayan/.test(tx), "the reason is said, the typing is kept: " + tx.slice(0, 300)); } finally { await s.close(); }
};
