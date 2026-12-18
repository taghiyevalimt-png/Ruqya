// 18.12 (round 5, texts and parsers).
// 1) «Bir sətirlə yaz» — lines as the receptionists really type them (WhatsApp style, az/ru/mixed) were misread:
//    «saat 3-də» / «в 3» / «3:30» gave 03:00 (outside 08:00–24:00: the booking vanished from the calendar) or nothing,
//    «15:00-da», «3 yarımda», «в 4 часа», «25 dekabr» were not understood and «saat», «в», «,» went into the name,
//    «(050) …» left «(» in the name, «17.12» (yesterday) became next year, «1.5 saat» became 1 May 2027,
//    «sabah 12.05» became 12 May, «Ali … İlkin» made the patient Ali the specialist Əli and «İlkin» the patient,
//    «hijama» / «ruqyə» were not the service, «050 123 45 60 saat 3» must keep «60» in the number.
// 2) WhatsApp: two numbers in one field («050 123 45 67 055 765 43 21») gave wa.me/0501234567055… (no such number);
//    «050 123 45 6» (a digit missing) gave a link to somebody else; the reserve text said «Loğman bəyin vaxt saxlanılıb»
//    (ungrammatical: «bəyin yanında vaxt»); «Psixoloq Aynur» → «psixoloq aynurun» (the name lost its capital).
// 3) ru: «2 неявок» → «2 неявки», «1 неявка», «5 неявок».
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const R3 = L.uuid(), R4 = L.uuid(), cAt = "2026-12-10T08:00:00Z", clock = "2026-12-18T05:00:00Z";   // Friday 18.12, 09:00 Baku
  const mkDb = () => {
    const db = L.seed(); db.appts = [];
    db.readers.push({ id: R3, name: "Loğman", archived: false, created_at: "2026-11-03T00:00:00Z", color: null, price: 0, share: 0 }, { id: R4, name: "Psixoloq Aynur", archived: false, created_at: "2026-11-04T00:00:00Z", color: null, price: 0, share: 0 });
    const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: "2026-12-19", duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", created_by: L.AGENT, created_at: cAt, updated_at: cAt }, o));
    mk({ time: "10:00", name: "Rezerv Xanım", phone: "050 123 45 67 055 765 43 21", reader_id: R3, status: "hold", hold_until: "2026-12-18T15:00:00Z" });
    mk({ time: "11:00", name: "Psix Pasiyent", phone: "050 222 33 44", reader_id: R4 });
    mk({ time: "12:00", name: "Yarımçıq Nömrə", phone: "050 123 45 6" });
    // «Gəlmədi» history: 2 for one patient, 1 for another, 5 for a third
    [["050 300 00 02", 2, "13:00"], ["050 300 00 01", 1, "14:00"], ["050 300 00 05", 5, "15:00"]].forEach(([ph, n, t]) => {
      for (let i = 0; i < n; i++) mk({ date: "2026-12-0" + (i + 1), time: "10:00", name: "Gəlməyən " + n, phone: ph, status: "noshow" });
      mk({ time: t, name: "Gəlməyən " + n, phone: ph }); });
    return db; };
  const listTexts = async (lang) => {
    const s = await L.open(L.OWNER, { db: mkDb(), lang, clock, init: [() => { try { localStorage.setItem("ruqya.view", "list") } catch (e) {} }] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await L.goDay(p, "2026-12-19"); await p.waitForTimeout(500);
      const r = await p.evaluate(() => ({ links: [...document.querySelectorAll('#main a[href*="wa.me"]')].map((x) => x.href), tels: [...document.querySelectorAll('#main a[href^="tel:"]')].map((x) => x.getAttribute("href")), text: document.getElementById("main").innerText }));
      check(!s.errors.length, lang + " no page errors: " + s.errors.join(" | "));
      return r;
    } finally { await s.close(); }
  };
  // 2) + 3)
  const az = await listTexts(""), txt = az.links.map((h) => decodeURIComponent(new URL(h).searchParams.get("text") || "")), j = JSON.stringify(txt);
  check(az.links.every((h) => /^https:\/\/wa\.me\/[1-9]\d{10,14}(\?|$)/.test(h)), "every wa.me link is a whole international number: " + JSON.stringify(az.links));
  check(az.links.some((h) => /wa\.me\/994501234567\?/.test(h)) && !az.links.some((h) => /0501234567055|994050123456/.test(h)), "two numbers → the first; a short number → no link: " + JSON.stringify(az.links));
  check(!az.tels.some((t) => t.replace(/\D/g, "").length > 15), "tel: dials one number: " + JSON.stringify(az.tels));
  check(txt.some((x) => /Loğman bəyin yanında vaxt saxlanılıb/.test(x)), "reserve: «Loğman bəyin yanında vaxt saxlanılıb»: " + j);
  check(txt.some((x) => /psixoloq Aynurun ruqya seansına/.test(x)), "«psixoloq Aynurun» keeps the capital: " + j);
  check(txt.every((x) => !/undefined|null|NaN| {2}/.test(x)) && txt.some((x) => /Siz sabah 19 dekabr, /.test(x)), "no undefined / double spaces, «sabah»: " + j);
  const ru = await listTexts("ru");
  check(/(^|\D)2 неявки/.test(ru.text) && /(^|\D)1 неявка/.test(ru.text) && /(^|\D)5 неявок/.test(ru.text) && !/(^|\D)[12] неявок/.test(ru.text), "ru plural of «неявка»: " + (ru.text.match(/\d+ неяв\S*/g) || []).join(", "));
  // 1) the one-line entry
  const s = await L.open(L.AGENT, { db: mkDb(), clock });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    const hasDur = await p.locator("#f-dur").count();
    const line = async (t) => { await p.fill("#f-line", ""); await p.waitForTimeout(80); await p.fill("#f-line", t); await p.waitForTimeout(200);
      return p.evaluate(() => { const v = (id) => (document.getElementById(id) || {}).value || "", sv = document.querySelector('input[name="f-service"]:checked');
        return { name: v("f-name"), phone: v("f-phone"), date: v("f-date"), time: v("f-time").slice(0, 5), reader: v("f-reader"), dur: v("f-dur"), service: sv ? sv.value : "", bad: ((document.querySelector("#f-lineinfo .bad") || {}).textContent || "") }; }); };
    const T = "2026-12-18", M = "2026-12-19";
    const cases = [
      ["Leyla xanım, 055 123 45 67, sabah saat 3-də", { name: "Leyla xanım", phone: "055 123 45 67", date: M, time: "15:00" }],
      ["завтра в 4 часа Ахмед +994 50 123 45 67", { name: "Ахмед", phone: "+994 50 123 45 67", date: M, time: "16:00" }],
      ["Aynur (050) 123 45 67 25 dekabr 15:30-da Loğman", { name: "Aynur", phone: "(050) 123 45 67", date: "2026-12-25", time: "15:30", reader: R3 }],
      ["Ali 050 111 22 33 sabah 12:00 İlkin", { name: "Ali", date: M, time: "12:00", reader: L.R2 }],
      ["Nərmin 050 111 22 34 17.12 14:00", { name: "Nərmin", date: "2026-12-17", time: "14:00" }],
      ["Zaur 050 111 22 35 sabah 12.05", { name: "Zaur", date: M, time: "12:05" }],
      ["Səbinə 050 111 22 36 1.5 saat sabah 14:00", { name: "Səbinə", date: M, time: "14:00", dur: hasDur ? "90" : "" }],
      ["Elvin 050 111 22 37 şənbə günü 3 yarımda", { name: "Elvin", date: M, time: "15:30" }],
      ["Mamed 050 111 22 38 bu gün 3:30pm hijama", { name: "Mamed", date: T, time: "15:30", service: "Hicama" }],
      ["Rəşad 050 123 45 60 saat 3", { name: "Rəşad", phone: "050 123 45 60", time: "15:00" }],
      ["Leyla 055 123 45 67 в 15:30", { name: "Leyla", time: "15:30" }],
      ["Gülnarə 050 111 22 39 sabah 12:00 Əli müəllim ruqyə", { name: "Gülnarə", date: M, reader: L.R1, service: "Ruqya" }],
    ];
    const bad = [];
    for (const [t, exp] of cases) { const r = await line(t);
      for (const k in exp) if (exp[k] !== "" && r[k] !== exp[k]) bad.push("«" + t + "» " + k + "=" + JSON.stringify(r[k]) + " (want " + exp[k] + ")");
      if (r.bad) bad.push("«" + t + "» not understood: " + r.bad);
      if (/\d|^\s|\s$|[,()]/.test(r.name)) bad.push("«" + t + "» name «" + r.name + "»");
      if (r.time && (r.time < "08:00")) bad.push("«" + t + "» time " + r.time + " before the day starts"); }
    check(!bad.length, "one-line entry:\n  " + bad.join("\n  "));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
