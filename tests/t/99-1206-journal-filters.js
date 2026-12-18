// 06.12 (owner): «списки кто что сделал улучши в настройках. Чтобы там можно было по фильтрам выбрать и посмотреть
// конкретных людей. А также их действия писалось максимально подробно, чтобы мы поняли кто что изменил».
// Ayarlar → İşçilər → «Dəyişikliklər jurnalı»: filters by person (asked from the server: uid=eq / is.null), by what
// (tbl=in), by action (op), by days (at=gte/lt), a search in the loaded lines, a tap on a name, «Daha çox göstər»;
// each line says what was done and every changed field «Ad: Güləndam → Günel» with the session's patient, day, time and
// specialist; a change of the «confirmed» tick (287 bare «dəyişdi» lines on the live journal) is said plainly. Russian too.
const { open, check, OWNER, AGENT, R1, seed, uuid, bakuToday } = require("../lib");
const A2 = uuid();
const iso = (daysAgo, h) => new Date(Date.parse(bakuToday(-daysAgo) + "T" + String(h).padStart(2, "0") + ":00:00Z") - 4 * 3600e3).toISOString();
function mk() {
  const db = seed(), t = bakuToday(), now = new Date().toISOString();
  db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
  const A1 = uuid();
  // newest first, as the server answers «order=id.desc»
  db.audit_log = [
    { id: 2010, at: iso(0, 16), uid: AGENT, tbl: "appts", op: "UPDATE", row_id: A1, old: { name: "Güləndam", date: t, time: "14:00", reader_id: R1, phone: null, place: "ofis" }, new: { name: "Günel", date: t, time: "14:00", reader_id: R1, phone: "0559990101", place: "onlayn" } },
    { id: 2009, at: iso(0, 15), uid: A2, tbl: "appts", op: "UPDATE", row_id: uuid(), old: { name: "Vüsal", date: t, confirmed: false }, new: { name: "Vüsal", date: t, confirmed: true } },
    { id: 2008, at: iso(0, 14), uid: A2, tbl: "appts", op: "INSERT", row_id: uuid(), old: null, new: { name: "Firudin", date: t, time: "21:00", reader_id: R1, phone: "050 222 33 44", duration: 60, service: "Ruqya", place: "ofis", price: 0, status: "wait", note: "", follow: 0, confirmed: false, settled: false, share: 0 } },
    { id: 2007, at: iso(0, 11), uid: OWNER, tbl: "products", op: "UPDATE", row_id: uuid(), old: { sort: 13 }, new: { sort: 14 } },
    { id: 2006, at: iso(0, 10), uid: OWNER, tbl: "app_settings", op: "UPDATE", row_id: "edit_grants", old: { value: { g: {} } }, new: { value: { g: { [A2]: [AGENT] } } } },
    { id: 2005, at: iso(1, 12), uid: AGENT, tbl: "appts", op: "DELETE", row_id: uuid(), old: { id: "x", name: "Səbinə", date: t, time: "11:00", reader_id: R1, phone: "055 000 11 22", status: "wait", created_by: AGENT }, new: null },
    { id: 2004, at: iso(10, 9), uid: null, tbl: "breaks", op: "UPDATE", row_id: uuid(), old: { title: "Namaz", start_time: "12:00", end_time: "14:00", reader_id: R1 }, new: { title: "Namaz", start_time: "12:00", end_time: "13:00", reader_id: R1 } },
  ];
  return db;
}
const lines = (p) => p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
async function openJournal(p) {
  await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
  await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250);
  await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
  await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor({ timeout: 5000 });
}
const settle = (p) => p.waitForTimeout(450);
module.exports = async () => {
  {
    const s = await open(OWNER, { db: mk() });
    try {
      const p = s.page; await openJournal(p);
      let L0 = await lines(p);
      check(L0.length === 7, "all 7 lines: " + L0.length);
      const g = L0.find((x) => /Güləndam/.test(x)) || "";
      check(/Qəbulu dəyişdi/.test(g) && /Günel · .*14:00 · Əli/.test(g), "the booking line says patient, day, time, specialist: " + g);
      check(/Ad: Güləndam → Günel/.test(g) && /Telefon: — → 0559990101/.test(g) && /Yer: Ofis → Onlayn/.test(g), "every changed field old → new: " + g);
      const v = L0.find((x) => /Vüsal/.test(x)) || "";
      check(/«Pasiyent təsdiqlədi» qeyd etdi/.test(v) && /Pasiyent təsdiqlədi: yox → bəli/.test(v), "the «confirmed» tick is said plainly (was a bare «dəyişdi»): " + v);
      const f = L0.find((x) => /Firudin/.test(x)) || "";
      check(/Yeni qəbul yazdı/.test(f) && /21:00/.test(f) && /Telefon: 050 222 33 44/.test(f) && /Müddət: 60 dəq/.test(f) && !/Status/.test(f), "a new booking lists its fields: " + f);
      const d = L0.find((x) => /Səbinə/.test(x)) || "";
      check(/Qəbulu SİLDİ/.test(d) && /Yazan: Nurlana/.test(d) && /Bərpa et/.test(d), "a deleted booking: who wrote it, restore: " + d);
      check(L0.some((x) => /Kataloqda məhsulun yerini dəyişdi/.test(x) && /Siyahıda yeri: 13 → 14/.test(x)), "a catalog reorder is named");
      check(L0.some((x) => /Kim kimin seansını dəyişə bilər/.test(x) && /Tahirə indi dəyişə bilər: Nurlana/.test(x)), "edit_grants: who may now change whose sessions");
      check(L0.some((x) => /Fasiləni dəyişdi/.test(x) && /Vaxt: 12:00–14:00 → 12:00–13:00/.test(x) && /Baza paneli/.test(x)), "a break change with the database panel as author (17.12 (3): start and end as one «Vaxt» line)");
      check(!L0.some((x) => /^\S+ (UPDATE|INSERT|DELETE)/.test(x)), "no raw table names");
      const days = await p.evaluate(() => document.querySelectorAll("#sheet h3.audday").length);
      check(days === 3, "grouped by day (today, yesterday, 10 days ago): " + days);
      // who did how much
      const chips = await p.evaluate(() => [...document.querySelectorAll('#sheet .auppl [data-act="audit-who"]')].map((b) => b.innerText.replace(/\s+/g, " ")));
      check(chips.some((x) => /Nurlana 2/.test(x)) && chips.some((x) => /Tahirə 2/.test(x)) && chips.some((x) => /Admin 2/.test(x)), "per-person counts: " + JSON.stringify(chips));
      // filter: a person (asked from the server)
      s.ctl.log = [];
      await p.selectOption("#au-who", AGENT); await settle(p);
      check(s.ctl.log.some((x) => /audit_log\?.*uid=eq\./.test(x) && x.includes(AGENT)), "the person filter is asked from the server: " + s.ctl.log.filter((x) => /audit_log/.test(x)).join(" | "));
      L0 = await lines(p);
      check(L0.length === 2 && L0.every((x) => /Nurlana/.test(x)), "only Nurlana's lines: " + JSON.stringify(L0));
      // + action: deleted only
      await p.click('#sheet [data-act="audit-f"][data-id="DELETE"]'); await settle(p);
      L0 = await lines(p); check(L0.length === 1 && /Səbinə/.test(L0[0]), "Nurlana + deleted: 1 line: " + L0.length);
      await p.click('#sheet [data-act="audit-f"][data-id="all"]'); await settle(p);
      await p.selectOption("#au-who", "-"); await settle(p);
      check(s.ctl.log.some((x) => /audit_log\?.*uid=is\.null/.test(x)), "«Baza paneli» asks uid is null");
      L0 = await lines(p); check(L0.length === 1 && /Fasilə/.test(L0[0]), "only the database panel's line");
      await p.selectOption("#au-who", ""); await settle(p);
      // what: settings
      await p.selectOption("#au-g", "set"); await settle(p);
      L0 = await lines(p); check(L0.length === 1 && /Kim kimin/.test(L0[0]), "what = settings: " + JSON.stringify(L0));
      await p.selectOption("#au-g", ""); await settle(p);
      // days: today
      await p.selectOption("#au-per", "today"); await settle(p);
      check(s.ctl.log.some((x) => /audit_log\?.*at=gte\./.test(x)), "the days are asked from the server");
      L0 = await lines(p); check(L0.length === 5 && !L0.some((x) => /Səbinə|Fasilə/.test(x)), "today: 5 lines: " + L0.length);
      // a chosen day: yesterday
      await p.selectOption("#au-per", "day"); await p.locator("#au-day").waitFor();
      await p.fill("#au-day", bakuToday(-1)); await p.dispatchEvent("#au-day", "change"); await settle(p);
      L0 = await lines(p); check(L0.length === 1 && /Səbinə/.test(L0[0]), "a chosen day: " + JSON.stringify(L0));
      await p.selectOption("#au-per", ""); await settle(p);
      // search in the loaded lines (phone digits, a name)
      await p.fill("#au-q", "05599"); await settle(p);
      L0 = await lines(p); check(L0.length === 1 && /Günel/.test(L0[0]), "search by phone digits: " + L0.length);
      check(await p.evaluate(() => document.activeElement && document.activeElement.id) === "au-q", "the search keeps the focus while typing");
      await p.fill("#au-q", "firudin"); await settle(p);
      L0 = await lines(p); check(L0.length === 1 && /Firudin/.test(L0[0]), "search by name (any case)");
      await p.fill("#au-q", ""); await settle(p);
      // a tap on a person's name in a line
      await p.click('#sheet .log [data-act="audit-who"][data-id="' + A2 + '"] >> nth=0'); await settle(p);
      check(await p.inputValue("#au-who") === A2, "a tap on the name chooses that person");
      L0 = await lines(p); check(L0.length === 2 && L0.every((x) => /Tahirə/.test(x)), "Tahirə's lines: " + L0.length);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // «Daha çox göstər»: 250 lines → 200, then the older 50
  {
    const db = seed(); db.audit_log = [];
    for (let i = 3249; i >= 3000; i--) db.audit_log.push({ id: i, at: iso(0, 10), uid: AGENT, tbl: "appts", op: "UPDATE", row_id: "r" + i, old: { name: "P" + i, date: bakuToday(), follow: 0 }, new: { name: "P" + i, date: bakuToday(), follow: 1 } });
    const s = await open(OWNER, { db });
    try {
      const p = s.page; await openJournal(p); await settle(p);
      check((await lines(p)).length === 200, "first page: 200");
      await p.click('#sheet [data-act="audit-more"]'); await p.waitForTimeout(700);
      const L1 = await lines(p);
      check(L1.length === 250 && /P3000/.test(L1[249]), "after «Daha çox göstər»: 250, the oldest last: " + L1.length);
      check(await p.locator('#sheet [data-act="audit-more"]').count() === 0, "no more button at the end");
      check(/Xatırlatmanı qeyd etdi/.test(L1[0]) && /Xatırlatma: 0 → 1/.test(L1[0]), "the reminder tick is named: " + L1[0]);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // Russian
  {
    const s = await open(OWNER, { db: mk(), lang: "ru" });
    try {
      const p = s.page; await openJournal(p);
      const L0 = await lines(p), g = L0.find((x) => /Güləndam/.test(x)) || "";
      check(/Изменил\(а\) приём/.test(g) && /Имя: Güləndam → Günel/.test(g) && /Телефон: — → 0559990101/.test(g), "Russian line: " + g);
      const body = await p.evaluate(() => document.getElementById("sheet").innerText);
      check(/Кто/i.test(body) && /Что/i.test(body) && /Удалённые/.test(body) && !/Yazılan|Silinən|Bütün vaxt/.test(body), "Russian filters: " + body.slice(0, 400));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
