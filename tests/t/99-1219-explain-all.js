// 19.12 (round 10, owner 18:26: «на видных местах везде подробно объяснения всему писать»): every screen outside
// Statistika has a short, always visible note that says how it counts — Pasiyentlər sections (not «Ləğv olunanlar»,
// which has its own), the filter's levels (✅✅✅ takes a booking out of «Ləğv olunanlar»), the patient's card (visits,
// with his own numbers), the booking window of a cancelled / sold booking, the day's list (marks), «Kim boşdur», the new
// booking form (Rezerv, usual service and length), Qeydiyyat, Ayarlar. 320 px: nothing wider than the screen. Russian too.
const { open, check, seed, uuid, OWNER, AGENT, R1 } = require("../lib");
const CR = "2026-12-01T06:00:00.000Z", CLOCK = "2026-12-19T08:00:00Z", DAY = "2026-12-19";
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-10", time: "10:00", duration: 90, name: "Kart Pasiyent", phone: "050 777 11 22", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: CR, updated_at: CR }, o);
const txt = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; }, sel);
const shown = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return "missing"; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
  if (!(r.height > 14) || cs.display === "none" || cs.visibility === "hidden") return "hidden " + r.height;
  if (r.left < -1 || r.right > innerWidth + 1) return "wider than the screen " + r.left + "–" + r.right;
  if (document.documentElement.scrollWidth > innerWidth + 1) return "page scrolls sideways " + document.documentElement.scrollWidth; return ""; }, sel);
const seedAll = () => {
  const db = seed();
  db.appts.push(
    ap({ date: "2026-12-10" }), ap({ date: "2026-12-12" }),
    ap({ date: "2026-12-15", status: "cancel", follow: 3 }),          // «Satış edildi», ended: a visit
    ap({ date: "2026-12-16", status: "cancel", follow: 1 }),          // a cancellation
    ap({ name: "Gəlməyən", phone: "050 777 11 33", date: "2026-12-17", status: "noshow", follow: 0 }),
    ap({ name: "Rezervli", phone: "050 777 11 44", date: "2026-12-24", status: "hold", hold_until: "2026-12-22T08:00:00Z" }),
    ap({ name: "Bugünkü", phone: "050 777 11 55", date: DAY, time: "15:00" }),
  );
  db.registrations = [{ id: uuid(), phone: "055 222 33 44", created_by: OWNER, created_at: "2026-12-19T07:00:00Z" }];
  return db;
};
const ready = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500); };
const sec = async (p, id) => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForTimeout(350); };

module.exports = async () => {
  {
    const s = await open(OWNER, { db: seedAll(), clock: CLOCK, viewport: { width: 320, height: 640 } });
    try {
      const p = s.page; await ready(p);
      // Pasiyentlər: every section has its note at the top of the list; «Ləğv olunanlar» has its own (cxwhy), not this one
      for (const [k, re] of [["all", /Pasiyentlər necə sayılır.*«Satış edildi» \(✅✅✅\) də gəliş sayılır/], ["mine", /«Mənim» nədir.*qəbulların sayıdır/], ["hold", /Rezerv nədir.*statistikaya düşmür/],
        ["conf", /«Təsdiq» bölməsi.*statistikanı dəyişmir/], ["lost", /«Qayıtmayanlar» kimdir.*90 gündən/], ["nophone", /«Nömrəsiz» nədir.*7 rəqəmdən az/]]) {
        await sec(p, k);
        const q = '#plist > .hnote[data-help="p-' + k + '"]';
        check(re.test(await txt(p, q)), k + ": note text: " + await txt(p, q));
        check((await shown(p, q)) === "", k + ": visible, fits 320 px: " + await shown(p, q));
        check(await p.evaluate(() => document.querySelector("#plist").firstElementChild.classList.contains("hnote")), k + ": at the top of the section");
      }
      await sec(p, "cancel");
      check((await p.locator("#plist .hnote").count()) === 0 && (await p.locator("#plist .cxwhy").count()) === 1, "«Ləğv olunanlar»: only its own note");
      // the filter: what each level means, ✅✅✅ leaves «Ləğv olunanlar», a «Gəlmədi» ✅✅✅ stays
      await p.click('#main [data-act="pf-open"]'); await p.locator("#sheet .pfchips").first().waitFor();
      const lv = await txt(p, '#sheet .hnote[data-help="levels"]');
      check(/✅ Birinci xatırlatma, ✅✅ İkinci xatırlatma/.test(lv) && /✅✅✅ Satış edildi — .*«Ləğv olunanlar»dan çıxır, Statistikada «Uğurlu»/.test(lv) && /«Gəlmədi» qəbulunda ✅✅✅ yalnız işarədir/.test(lv), "filter levels: " + lv);
      check((await shown(p, '#sheet .hnote[data-help="levels"]')) === "", "filter note visible: " + await shown(p, '#sheet .hnote[data-help="levels"]'));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      // the patient's card: his own numbers (2 sessions + 1 «Satış edildi» = 3 visits; 1 «Ləğv»; 0 «Gəlmədi»)
      await sec(p, "all"); await p.click('#plist [data-act="patient"] >> text=Kart Pasiyent'); await p.locator("#sheet .pvisits").waitFor();
      const cd = await txt(p, '#sheet .hnote[data-help="card"]');
      check(/Gəliş: 3 — /.test(cd) && /«Ləğv» \(1\) və «Gəlmədi» \(0\) gəliş sayılmır/.test(cd), "card: " + cd);
      check((await shown(p, '#sheet .hnote[data-help="card"]')) === "", "card note visible");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      // Qəbullar: the day's list ends with the marks; «Kim boşdur» says what its buttons do
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      await p.click('#top [data-act="view"][data-id="list"]'); await p.waitForTimeout(400);
      const dl = await txt(p, '#main .hnote[data-help="day"]');
      check(/İşarələr/.test(dl) && /⏳ — rezerv/.test(dl) && /Gümüşü — «Satış edildi»/.test(dl) && /⭐VIP/.test(dl), "day list marks: " + dl);
      check((await shown(p, '#main .hnote[data-help="day"]')) === "", "day note visible: " + await shown(p, '#main .hnote[data-help="day"]'));
      await p.click('[data-act="free"]'); await p.locator("#sheet .freehelp").waitFor();
      check(/yeni qəbul açılır/.test(await txt(p, "#sheet .freehelp")), "Kim boşdur: " + await txt(p, "#sheet .freehelp"));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      // the new booking form: usual service and length, «Yazdı» = today; Rezerv
      await p.click("#fab"); await p.locator("#f-name").waitFor();
      check(/adi müddəti və xidməti/.test(await txt(p, "#sheet .fhelp")) && /«Yazdı» bugün sayılır/.test(await txt(p, "#sheet .fhelp")), "form: " + await txt(p, "#sheet .fhelp"));
      check(/«Qəbula çevir»dən sonra/.test(await txt(p, "#sheet .holdhelp")), "Rezerv: " + await txt(p, "#sheet .holdhelp"));
      check((await shown(p, "#sheet .holdrow")) === "", "Rezerv row fits 320 px: " + await shown(p, "#sheet .holdrow"));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      // Qeydiyyat
      await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor(); await p.waitForTimeout(400);
      check(/«Sizin bugün» — sizin yazdıqlarınız/.test(await txt(p, "#main .reghelp")) && (await shown(p, "#main .reghelp")) === "", "Qeydiyyat: " + await txt(p, "#main .reghelp"));
      // Ayarlar
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
      for (const [k, re] of [["spec", /yeni qəbulda özü qoyulan/], ["breaks", /Fasilə vaxtına qəbul yazılmır/], ["staff", /Rol statistikaya təsir edir/]]) {
        await p.click('#top [data-act="set-sec"][data-id="' + k + '"]'); await p.waitForTimeout(300);
        check(re.test(await txt(p, "#main .sethelp")) && (await shown(p, "#main .sethelp")) === "", "Ayarlar " + k + ": " + await txt(p, "#main .sethelp"));
      }
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
  // Russian
  {
    const s = await open(OWNER, { db: seedAll(), clock: CLOCK, lang: "ru", viewport: { width: 320, height: 640 } });
    try {
      const p = s.page; await ready(p);
      await sec(p, "all");
      const t = await txt(p, '#plist > .hnote[data-help="p-all"]');
      check(/Как считаются пациенты/.test(t) && /«Продажа сделана» \(✅✅✅\) тоже считается посещением/.test(t) && !/[əğı]/.test(t), "ru patients: " + t);
      await p.click('#plist [data-act="patient"] >> text=Kart Pasiyent'); await p.locator("#sheet .pvisits").waitFor();
      const cd = await txt(p, '#sheet .hnote[data-help="card"]');
      check(/Посещений: 3 — /.test(cd) && /Отмены \(1\) и неявки \(0\)/.test(cd), "ru card: " + cd);
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      await p.click('#main [data-act="pf-open"]'); await p.locator("#sheet .pfchips").first().waitFor();
      check(/Что значит уровень/.test(await txt(p, '#sheet .hnote[data-help="levels"]')), "ru levels");
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
