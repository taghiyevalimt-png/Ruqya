// 22.12 (owner): «Символ настроек — шестерёнка»; a patient with 2 cancelled bookings or more has 🚫 before the name on the calendar, in the
// day's list and in the lists of «Pasiyentlər», and a red line under the name in the patient's and the booking's window.
// «Gəlmədi», «Satış edildi» (✅✅✅) and the deleted patients («Anonim») are not counted.
const { open, check, OWNER, AGENT, seed, R1, R2, bakuToday, uuid } = require("../lib");
const now = new Date().toISOString();
const row = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(), time: "10:00", duration: 90, name: "X", phone: "", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
const AZ = "Diqqət! Bu pasiyent artıq 2 dəfə və ya daha çox ləğv edib!", RU = "Внимание! Этот пациент уже отменял 2 раза или больше!";
const P = { "İki Ləğv": "0501110001", "Bir Ləğv": "0501110002", "Gəlməyən": "0501110003", "Satılan": "0501110004", "Vip İki": "0501110005", "Rezerv İki": "0501110006", "Qısa İki": "0501110007", "Anonim": "", "Köhnə Gələn": "0501110008" };
module.exports = async () => {
  const db = seed(); db.appts = [];
  const old = (name, d, st) => db.appts.push(row({ name, phone: P[name], date: bakuToday(d), time: "09:00", created_at: bakuToday(d) + "T05:00:00Z", ...st })), C = { status: "cancel" };
  for (const n of ["İki Ləğv", "Vip İki", "Rezerv İki", "Qısa İki", "Anonim", "Köhnə Gələn"]) { const k = n === "Köhnə Gələn" ? -120 : -3; old(n, k, C); old(n, k - 1, C); }
  old("Bir Ləğv", -3, C); old("Bir Ləğv", -4, { status: "cancel", follow: 3 });
  old("Gəlməyən", -3, { status: "noshow" }); old("Gəlməyən", -4, { status: "noshow" }); old("Gəlməyən", -5, C);
  old("Satılan", -3, { status: "cancel", follow: 3 }); old("Satılan", -4, { status: "cancel", follow: 3 }); old("Satılan", -5, { status: "cancel", follow: 2 });
  for (let i = 0; i < 5; i++) old("Vip İki", -10 - i, {});
  old("Köhnə Gələn", -130, {});
  const day = (name, time, o) => db.appts.push(row({ name, phone: P[name], time, ...o }));
  day("İki Ləğv", "08:00"); day("Bir Ləğv", "10:00"); day("Gəlməyən", "12:00"); day("Satılan", "14:00"); day("Vip İki", "16:00"); day("Qısa İki", "18:00", { duration: 30 }); day("Anonim", "19:00");
  day("Rezerv İki", "08:00", { reader_id: R2, status: "hold", hold_until: new Date(Date.now() + 2 * 864e5).toISOString() });
  day("İki Ləğv", "12:00", { reader_id: R2, status: "cancel", follow: 3 });   // his «Satış edildi»: silver, still 🚫 (two others are cancelled)
  day("İki Ləğv", "10:00", { date: bakuToday(1) });   // 28.12: late in the evening today's sessions are over and «Təsdiq» was rightly empty: this one is always ahead
  const want = { "İki Ləğv": 1, "Bir Ləğv": 0, "Gəlməyən": 0, "Satılan": 0, "Vip İki": 1, "Rezerv İki": 1, "Qısa İki": 1, "Anonim": 0, "Köhnə Gələn": 1 };
  for (const lang of ["az", "ru"]) {
    const s = await open(OWNER, { db: JSON.parse(JSON.stringify(db)), lang }), bad = [];
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2000);
      const ic = await p.evaluate(() => { const v = (t) => document.querySelector('#tabs [data-tab="' + t + '"] svg'), c = v("readers").querySelector("circle"), a = getComputedStyle(v("readers")), b = getComputedStyle(v("patients")); return { c: c && [c.getAttribute("cx"), c.getAttribute("cy")].join(), n: v("readers").querySelectorAll("circle").length, same: ["width", "height", "strokeWidth", "fill", "stroke"].every((k) => a[k] === b[k]) }; });
      if (ic.c !== "12,12" || ic.n !== 1 || !ic.same) bad.push("«Ayarlar» is not a gear (a ring in the middle) in the style of the other tabs: " + JSON.stringify(ic));
      const signs = async (where, sel) => { const l = await p.evaluate((q) => [...document.querySelectorAll(q)].map((b) => { const i = b.querySelector(".cxs"); return { t: b.textContent, first: !!i && b.textContent.indexOf("🚫") === 0, lab: i && i.getAttribute("role") === "img" && i.getAttribute("aria-label") }; }), sel), seen = {};
        for (const x of l) for (const n of Object.keys(want)) if (x.t.includes(n)) { seen[n] = 1; if (x.first !== !!want[n]) bad.push(where + ": " + x.t); if (want[n] && x.lab !== (lang === "ru" ? "отменял 2 раза или больше" : "2 dəfə və ya daha çox ləğv edib")) bad.push(where + ": name for screen readers " + x.lab); } return Object.keys(seen).length; };
      let n = await signs("calendar", "#cal .ev b"); if (n < 8) bad.push("calendar: names seen " + n);
      if (!(await p.evaluate(() => { const v = document.querySelector("#cal .ev.vip b").textContent; return /🚫/.test(v) && /⭐/.test(v); }))) bad.push("VIP + 🚫: both");
      if (!(await p.locator("#cal .ev.silv .cxs").count()) || !(await p.locator("#cal .ev.hold .cxs").count()) || !(await p.locator("#cal .ev.tiny .cxs").count())) bad.push("silver, reserve, 30 minutes: the sign is missing");
      // the windows
      const win = async (name) => { await p.locator("#cal .ev", { hasText: name }).first().click(); await p.waitForTimeout(600); const g = () => p.evaluate(() => { const h = document.querySelector("#sheet h2"), x = document.querySelector("#sheet .cxal"); return x && { t: x.textContent, under: h.nextElementSibling === x, alert: x.getAttribute("role") }; });
        const out = [await g()]; if (await p.locator("#sheet .pglance").count()) { await p.click("#sheet .pglance"); await p.waitForTimeout(600); out.push(await g()); } await p.keyboard.press("Escape"); await p.waitForTimeout(450); return out; };
      for (const x of (await win("İki Ləğv")).concat(await win("Rezerv İki"))) if (!x || x.t !== "🚫" + (lang === "ru" ? RU : AZ) || !x.under || x.alert === "alert") bad.push("window: " + JSON.stringify(x));
      for (const nm of ["Bir Ləğv", "Gəlməyən", "Satılan", "Anonim"]) if ((await win(nm)).some(Boolean)) bad.push("window of «" + nm + "» has the red line");
      await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(500); n = await signs("list", "#main .card .who b"); if (n < 8) bad.push("list: names seen " + n);
      const note = async () => p.evaluate(() => [...document.querySelectorAll("#main .hnote li")].some((e) => /^🚫 — /.test(e.textContent))); if (!(await note())) bad.push("the day's note does not explain 🚫");
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500); n = await signs("patients", "#plist .prow b"); if (n < 8) bad.push("patients: names seen " + n); if (!(await note())) bad.push("the patients' note does not explain 🚫");
      for (const sec of ["mine", "hold", "cancel", "conf", "lost"]) { const c = p.locator('[data-act="p-sec"][data-id="' + sec + '"]'); if (!(await c.count())) continue; await c.click(); await p.waitForTimeout(700); n = await signs(sec, "#plist .who b"); if (/hold|cancel|conf|lost/.test(sec) && !n) bad.push(sec + ": empty"); }
      check(!bad.length, lang + ": " + bad.join("; ")); check(!s.errors.length, s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
