// 19.12 (owner 18:13 screenshots «Cəmi 61 ləğv olunan qəbul» vs Statistika «Ləğv 51», the same week; 18:15 «görünən yerdə
// ətraflı izah yaz»; 18:26 «✅✅✅ — ləğv olunanlardan sil; statistika ilə siyahı bərabər olsun»; 18:28 specialist-own in a
// separate block outside «Cəmi»). Pasiyentlər → «Ləğv olunanlar»:
//  - «Satış edildi» (✅✅✅ on a «Ləğv») is not in the list at all;
//  - «Cəmi N» counts what Statistika «Ləğv» counts — the same week gives the same number (Ümumi cədvəl «Cəmi»);
//  - bookings written by the specialist himself / by a person hidden in statistics are in a separate block
//    «Statistikaya düşməyən ləğvlər — N» below, outside «Cəmi»;
//  - an always-visible note «Bu siyahı necə sayılır» under «Cəmi», above the cards (session day vs written day with the
//    owner's 1-«Yazdı»-5-«Ləğv» example, ✅✅✅, the separate block when there is one, «Ləğv» is never hand-corrected); ru.
// (Rewritten 19.12 evening: the first version tested a note that split «Cəmi» into sold / specialist / hidden parts.)
const { open, check, seed, uuid, goSec, OWNER, AGENT, SPEC, R1 } = require("../lib");
const HID = "44444444-4444-4444-8444-444444444444";
const CR = "2026-12-13T06:00:00.000Z";
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-15", time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: CR, updated_at: CR }, o);
let ph = 0; const P = () => "050 400 00 " + String(10 + ph++);
const openCancel = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(600); };
const note = async (p) => p.evaluate(() => { const e = document.querySelector("#plist .cxwhy"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; });
const cemi = async (p) => { const m = (await p.textContent("#plist")).match(/Cəmi (\d+) ləğv olunan qəbul/); return m ? +m[1] : -1; };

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
      ap({ name: "Bu1", phone: P(), date: "2026-12-20" }),   // this week: an agent's only
    );
    const s = await open(OWNER, { db, clock: "2026-12-19T08:00:00Z", viewport: { width: 360, height: 800 } });
    try {
      const p = s.page; await openCancel(p);
      await p.click('#plist [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(300);
      check(/Keçən həftə/.test(await p.$eval("#plist .pcweek .label", (e) => e.textContent)), "last week chosen");
      const all = await p.textContent("#plist");
      check(!/Sold1|Sold2/.test(all), "«Satış edildi» is not in the list: " + all.slice(0, 200));
      check(await cemi(p) === 3, "«Cəmi 3» (A1, A2, A3): " + await cemi(p));
      const t = await note(p);
      check(/^Bu siyahı necə sayılır/.test(t), "the note's title: " + t);
      check(/Statistikada bu həftənin «Ləğv» rəqəmi ilə eynidir/.test(t), "says «Cəmi» = statistics «Ləğv»: " + t);
      check(/seansın gününə görə/.test(t) && /yazıldığı günə görə/.test(t) && /1 «Yazdı»sı və 5 «Ləğv»i/.test(t), "session day vs written day, the owner's example: " + t);
      check(/«Satış edildi» \(✅✅✅\) ləğv sayılmır/.test(t), "✅✅✅ is not a cancellation: " + t);
      check(/Mütəxəssisin özünün yazdığı ləğvlər aşağıda ayrıca/.test(t), "mentions the separate block when there is one: " + t);
      check(/«Ləğv» əl ilə düzəldilmir/.test(t) && !/düzəldilmiş rəqəm görünür/.test(t), "no hint at hand corrections of «Ləğv» (they do not exist): " + t);
      // the note sits right under «Cəmi N», above the cards, visible, fits 360 px
      const pos = await p.evaluate(() => { const n = document.querySelector("#plist .cxwhy"), c = document.querySelector("#plist .card"), h = document.querySelector("#plist .cxtot"), r = n && n.getBoundingClientRect();
        return { ok: !!(n && c && h && (h.compareDocumentPosition(n) & 4) && (n.compareDocumentPosition(c) & 4)), vis: !!(r && r.height > 40 && getComputedStyle(n).display !== "none" && getComputedStyle(n).visibility !== "hidden"), fit: !!(r && r.right <= innerWidth + 1), fs: n ? parseFloat(getComputedStyle(n).fontSize) : 0 }; });
      check(pos.ok && pos.vis && pos.fit && pos.fs >= 12, "under «Cəmi», above the list, visible, fits: " + JSON.stringify(pos));
      // the separate block: Spec1 + Hid1, after the main cards
      const aside = await p.evaluate(() => { const h = document.querySelector("#plist h3.cxaside"); if (!h) return null; const after = [...document.querySelectorAll("#plist .card")].filter((c) => h.compareDocumentPosition(c) & 4).map((c) => c.querySelector(".who b").textContent.replace(/[^\w]/g, ""));
        return { h: h.textContent.replace(/\s+/g, " ").trim(), after }; });
      check(aside && /Statistikaya düşməyən ləğvlər — 2/.test(aside.h) && JSON.stringify(aside.after.sort()) === JSON.stringify(["Hid1", "Spec1"]), "separate block: " + JSON.stringify(aside));
      // the agents' table: only Nurlana's 3, no ✅✅✅ column
      const rows = await p.$$eval("#plist .cstat tbody tr", (tr) => tr.map((r) => [...r.cells].map((c) => c.textContent.trim()).join(",")));
      check(JSON.stringify(rows) === JSON.stringify(["Nurlana,1,0,2"]), "agents' table: " + JSON.stringify(rows));
      // Statistika, the same week: «Ləğv» = 3
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await goSec(p, "week"); await p.waitForTimeout(400);
      const hd = await p.evaluate(() => [...document.querySelectorAll('[data-st^="big-"] thead tr.sub th')].map((x) => x.textContent.trim()));
      const tot = await p.evaluate(() => [...document.querySelector('[data-st^="big-"] tfoot tr').cells].map((c) => c.textContent.trim()));
      const tile = await p.evaluate(() => +document.querySelectorAll("#main .pertot > div")[2].querySelector("b").textContent);
      check(/12 dekabr/.test(await p.textContent("#main .sthead")) && +tot[hd.indexOf("Ləğv") + 1] === 3 && tile === 3, "Statistika «Ləğv» " + tot[hd.indexOf("Ləğv") + 1] + " / tile " + tile + " = list «Cəmi» 3");
      // this week: no separate block → no line about it
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
      await p.click('#plist [data-act="pc-week"][data-n="1"]'); await p.waitForTimeout(300);
      const t2 = await note(p);
      check(await cemi(p) === 1 && /^Bu siyahı necə sayılır/.test(t2) && !/Mütəxəssisin özünün/.test(t2) && !(await p.locator("#plist h3.cxaside").count()), "this week: the note without the separate-block line: " + t2);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // Russian
  {
    const db = seed();
    db.appts.push(ap({ name: "S", phone: P(), follow: 3 }), ap({ name: "B", phone: P() }), ap({ name: "C", phone: P(), created_by: SPEC, time: "12:00" }));
    const s = await open(OWNER, { db, clock: "2026-12-19T08:00:00Z", lang: "ru" });
    try {
      const p = s.page; await openCancel(p);
      const t = await note(p), all = await p.textContent("#plist");
      check(/^Как считается этот список/.test(t) && /не отмена/.test(t) && /по дню сеанса/.test(t) && !/[əğış]/.test(t.replace(/«[^»]*»/g, "")), "ru note: " + t);
      const names = await p.$$eval("#plist .card .who b", (b) => b.map((x) => x.textContent.trim()));
      check(/Всего отменённых записей: 1/.test(all) && !names.includes("S") && names.length === 2 && /Отмены, которые не входят в статистику — 1/.test(all), "ru: sold out, 1 counted, 1 apart: " + JSON.stringify(names) + " " + all.slice(0, 300));
    } finally { await s.close(); }
  }
};
