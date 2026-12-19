// 19.12 (owner, screenshots «Cəmi 61 ləğv olunan qəbul» vs Statistika «Ləğv 51», the same week): «hamı elə bilir ki,
// tətbiqdə xəta var — görünən yerdə ətraflı izah yaz». Under «Cəmi N» in Pasiyentlər → «Ləğv olunanlar» a visible note
// splits N by the statistics' own rules: «Satış edildi» → Uğurlu, written by the specialist himself, written by a person
// hidden in statistics; the rest is the statistics' «Ləğv». The rest must equal statData("sales") «Ləğv» of the same week.
const { open, check, seed, uuid, goSec, OWNER, AGENT, SPEC, R1 } = require("../lib");
const HID = "44444444-4444-4444-8444-444444444444";
const CR = "2026-12-13T06:00:00.000Z";
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-15", time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: CR, updated_at: CR }, o);
let ph = 0; const P = () => "050 400 00 " + String(10 + ph++);
const openCancel = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(600); };
const note = async (p) => p.evaluate(() => { const e = document.querySelector("#plist .cxwhy"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; });

module.exports = async () => {
  {
    const db = seed();
    db.staff.push({ id: HID, name: "Gizli", role: "agent", want: null, created_at: CR, hide_stats: true });
    db.appts.push(
      ap({ name: "A1", phone: P(), time: "09:00" }),
      ap({ name: "A2", phone: P(), time: "11:00", status: "noshow" }),
      ap({ name: "A3", phone: P(), time: "13:00", follow: 1 }),
      ap({ name: "Sold1", phone: P(), time: "15:00", follow: 3 }),
      ap({ name: "Sold2", phone: P(), date: "2026-12-16", follow: 3 }),
      ap({ name: "Spec1", phone: P(), date: "2026-12-17", created_by: SPEC }),
      ap({ name: "Hid1", phone: P(), date: "2026-12-17", time: "12:00", created_by: HID }),
    );
    const s = await open(OWNER, { db, clock: "2026-12-19T08:00:00Z", viewport: { width: 360, height: 800 } });
    try {
      const p = s.page; await openCancel(p);
      await p.click('#plist [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(300);
      const lb = await p.$eval("#plist .pcweek .label", (e) => e.textContent);
      check(/Keçən həftə/.test(lb), "last week chosen: " + lb);
      const t = await note(p);
      check(/Bu rəqəm niyə Statistikadakı «Ləğv»dən fərqlidir\?/.test(t), "the note is there: " + t);
      check(/bütün ləğv olunan qəbullar var — 7/.test(t) && /«Ləğv» sütununa bunlardan 3 düşür \(eyni həftə/.test(t), "7 here, 3 in statistics: " + t);
      check(/− 2 — «Satış edildi»/.test(t) && /− 1 — mütəxəssis özü yazıb/.test(t) && /− 1 — statistikada gizlədilən/.test(t) && /Bu xəta deyil/.test(t), "the split: " + t);
      // the note sits right under «Cəmi N», above the cards, and is visible
      const pos = await p.evaluate(() => { const n = document.querySelector("#plist .cxwhy"), c = document.querySelector("#plist .card"), h = [...document.querySelectorAll("#plist p.hint")].find((e) => /Cəmi \d+ ləğv/.test(e.textContent)); return !!(n && c && h && (h.compareDocumentPosition(n) & 4) && (n.compareDocumentPosition(c) & 4) && n.offsetHeight > 40); });
      check(pos, "under «Cəmi», above the list");
      // oracle: the rest equals «Ləğv» in Statistika → last week → «Ümumi cədvəl» Cəmi (the screen the owner compared)
      const rest = +((t.match(/bunlardan (\d+) düşür/) || [])[1]);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await goSec(p, "week"); await p.waitForTimeout(400);
      const hd = await p.evaluate(() => [...document.querySelectorAll('[data-st^="big-"] thead tr.sub th')].map((x) => x.textContent.trim()));
      const tot = await p.evaluate(() => [...document.querySelector('[data-st^="big-"] tfoot tr').cells].map((c) => c.textContent.trim()));
      const sh = await p.textContent("#main .sthead");
      check(/12/.test(sh) && +tot[hd.indexOf("Ləğv") + 1] === rest && rest === 3, "Statistika «Ləğv» " + tot[hd.indexOf("Ləğv") + 1] + " = note " + rest + " / " + sh);
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
      // a week where nothing differs: no note
      await p.click('#plist [data-act="pc-week"][data-n="1"]'); await p.waitForTimeout(300);
      check((await note(p)) === "", "no note when the numbers agree");
    } finally { await s.close(); }
  }
  // Russian
  {
    const db = seed();
    db.appts.push(ap({ name: "S", phone: P(), follow: 3 }), ap({ name: "B", phone: P() }));
    const s = await open(OWNER, { db, clock: "2026-12-19T08:00:00Z", lang: "ru" });
    try {
      const p = s.page; await openCancel(p);
      const t = await note(p);
      check(/Почему это число отличается от «Ləğv» в статистике\?/.test(t) && /продажа состоялась/.test(t) && /Это не ошибка/.test(t), "ru note: " + t);
    } finally { await s.close(); }
  }
};
