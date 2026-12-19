// 19.12 (owner): «Nərmini seçəndə yalnız onun ləğv olunanları görünür — həftələrə görə də süzmək istəyirəm (bu həftə,
// keçən həftə …)». Pasiyentlər → «Ləğv olunanlar»: a week bar («Hamısı» + ‹ label ›) under the filter line; weeks are
// Saturday–Friday; a booking belongs to the week of its SESSION day; the list, «Cəmi N» and the agents' table (and its
// copy text) follow the week together with the filter; an older week that is not loaded yet shows a note while loading.
const { open, check, seed, uuid, OWNER, AGENT, R1 } = require("../lib");
const AG2 = "33333333-3333-4333-8333-333333333333";
const CR = "2026-12-19T06:00:00.000Z";
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-19", time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: CR, updated_at: CR }, o);
let ph = 0; const P = () => "050 300 00 " + String(10 + ph++);
const cemi = async (p) => { const m = (await p.textContent("#plist")).match(/Cəmi (\d+) ləğv olunan qəbul/); return m ? +m[1] : -1; };
const rows = async (p) => p.$$eval("#plist .cstat tbody tr", (tr) => tr.map((r) => [...r.children].map((c) => c.textContent.trim()).join(",")));
const label = async (p) => p.$eval("#plist .pcweek .label", (e) => e.textContent.replace(/\s+/g, " ").trim());
const pressedAll = async (p) => p.$eval('#plist [data-act="pc-wall"]', (e) => e.getAttribute("aria-pressed"));
const dis = async (p, n) => p.$eval('#plist [data-act="pc-week"][data-n="' + n + '"]', (e) => e.disabled);
const tap = async (p, sel) => { await p.click("#plist " + sel); await p.waitForTimeout(250); };
const openCancel = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(600); };

module.exports = async () => {
  // ---- A: Saturday 19.12.2026 12:00 Baku (the first day of a week)
  {
    const db = seed();
    db.staff.push({ id: AG2, name: "Leyla", role: "agent", want: null, created_at: CR, hide_stats: false });
    db.appts.push(
      ap({ name: "Nur ŞənbəBu", phone: P(), date: "2026-12-19", time: "08:00", follow: 1 }),          // this week, its Saturday
      ap({ name: "Nur CüməBu", phone: P(), date: "2026-12-25", time: "18:00" }),                      // this week, its Friday (future)
      ap({ name: "Nur CüməKeçən", phone: P(), date: "2026-12-18", time: "23:30", follow: 2, created_at: "2026-12-19T05:00:00Z" }), // last week's Friday (written this week)
      ap({ name: "Ley ŞənbəKeçən", phone: P(), date: "2026-12-12", time: "08:00", status: "noshow", created_by: AG2 }), // last week's Saturday
      ap({ name: "Ley CüməÖnki", phone: P(), date: "2026-12-11", time: "20:00", follow: 2, created_by: AG2 }), // the week before, Friday
      // 19.12 (owner 18:26): «Satış edildi» (✅✅✅) is no longer a cancellation — never in the list, in no week
      ap({ name: "Ley Satıldı", phone: P(), date: "2026-12-16", time: "16:00", follow: 3, created_by: AG2 }),
      ap({ name: "Nur ŞənbəÖnki", phone: P(), date: "2026-12-05", time: "09:00" }),                    // the week before, Saturday
      ap({ name: "Ley Noyabr", phone: P(), date: "2026-11-30", time: "11:00", created_by: AG2 }),      // 28.11–04.12
      ap({ name: "Nur Gələn", phone: P(), date: "2026-12-26", time: "11:00" }),                       // next week: only in «Hamısı»
      ap({ name: "Gəlib Bu", phone: P(), date: "2026-12-19", time: "09:00", status: "wait" }),         // not cancelled
    );
    const s = await open(OWNER, { db, clock: "2026-12-19T08:00:00Z", viewport: { width: 320, height: 700 } });
    try {
      const p = s.page; await p.context().grantPermissions(["clipboard-read", "clipboard-write"]); await openCancel(p);
      check(await p.locator("#plist .pcweek").count() === 1, "the week bar is there");
      const order = await p.evaluate(() => { const b = document.querySelector("#plist .pcweek"), t = document.querySelector("#plist .cstat"), f = document.querySelector(".pfbar"); return !!(b && t && (!f || (f.compareDocumentPosition(b) & 4)) && (b.compareDocumentPosition(t) & 4)); });
      check(order, "under the filter line, above the agents' table: " + await p.evaluate(() => [...document.querySelectorAll(".pfbar,#plist .pcweek,#plist .cstat")].map((e) => e.className + "@" + (e.parentNode.id || e.parentNode.className)).join(" | ")));
      check(await pressedAll(p) === "true" && await cemi(p) === 8, "default «Hamısı»: all 8: " + await cemi(p));
      check(!(await dis(p, -1)) && !(await dis(p, 1)), "from «Hamısı» both arrows work");
      // › from «Hamısı» = this week
      await tap(p, '[data-act="pc-week"][data-n="1"]');
      let lb = await label(p);
      check(/Bu həftə/.test(lb) && /19–25 dekabr 2026/.test(lb), "this week label: " + lb);
      check(await pressedAll(p) === "false" && await dis(p, 1), "this week: «Hamısı» off, › disabled");
      let t = await p.textContent("#plist");
      check(await cemi(p) === 2 && /Nur ŞənbəBu/.test(t) && /Nur CüməBu/.test(t) && !/Nur CüməKeçən|Nur Gələn|Gəlib Bu/.test(t), "this week: Saturday 19 and Friday 25 only: " + t.slice(0, 300));
      check(JSON.stringify(await rows(p)) === JSON.stringify(["Nurlana,1,0,1"]), "table this week (no ✅✅✅ column): " + JSON.stringify(await rows(p)));
      // ‹ = last week: Friday 18.12 23:30 belongs here, Saturday 12.12 too (session day decides, not created_at)
      await tap(p, '[data-act="pc-week"][data-n="-1"]');
      lb = await label(p); t = await p.textContent("#plist");
      check(/Keçən həftə/.test(lb) && /12–18 dekabr 2026/.test(lb), "last week label: " + lb);
      check(await cemi(p) === 2 && /Nur CüməKeçən/.test(t) && /Ley ŞənbəKeçən/.test(t) && !/Ley CüməÖnki|Nur ŞənbəBu|Ley Satıldı/.test(t), "last week (the sold one is not here): " + t.slice(0, 300));
      let r = await rows(p);
      check(r.indexOf("Nurlana,0,1,0") >= 0 && r.indexOf("Leyla,0,0,1") >= 0 && r.indexOf("Cəmi,0,1,1") >= 0, "table last week: " + JSON.stringify(r));
      // copy text carries the week
      await p.click('#plist [data-st="cx"] [data-act="st-copy-t"]'); await p.waitForTimeout(300);
      const ct = await p.evaluate(() => navigator.clipboard.readText());
      check(/^Ləğv olunanlar — agentlər üzrə — Keçən həftə · 12 dekabr – 18 dekabr 2026/.test(ct) && /Nurlana - .*✅✅ 1/.test(ct) && /Leyla - .*etməyib 1/.test(ct), "copy text follows the week: " + ct);
      // ‹ again: the week before — only dates
      await tap(p, '[data-act="pc-week"][data-n="-1"]');
      lb = await label(p); t = await p.textContent("#plist");
      check(lb === "5–11 dekabr 2026", "older week: only the dates: " + lb);
      check(await cemi(p) === 2 && /Ley CüməÖnki/.test(t) && /Nur ŞənbəÖnki/.test(t), "week before: " + t.slice(0, 200));
      // the agent filter together with the week
      await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.click('#sheet [data-act="pf-tog"][data-g="a"][data-id="' + AG2 + '"]'); await p.click('#sheet .btns [data-act="close"]'); await p.waitForTimeout(400);
      check(await p.evaluate(() => { const f = document.querySelector(".pfbar"), b = document.querySelector("#plist .pcweek"); return !!(f && b && /Leyla/.test(f.textContent) && (f.compareDocumentPosition(b) & 4)); }), "the bar is under the «Leyla · Təmizlə» line");
      check(await cemi(p) === 1 && JSON.stringify(await rows(p)) === JSON.stringify(["Leyla,0,1,0"]) && (await label(p)) === "5–11 dekabr 2026", "Leyla in that week: " + JSON.stringify(await rows(p)));
      await tap(p, '[data-act="pc-week"][data-n="1"]');
      check(await cemi(p) === 1 && /Ley ŞənbəKeçən/.test(await p.textContent("#plist")), "Leyla last week");
      await tap(p, '[data-act="pc-week"][data-n="1"]');
      check(/Filtrə uyğun heç nə yoxdur/.test(await p.textContent("#plist")) && await p.locator("#plist .pcweek").count() === 1, "Leyla this week: none, the bar stays");
      await tap(p, '[data-act="pc-wall"]');
      check(await pressedAll(p) === "true" && await cemi(p) === 3, "«Hamısı» + Leyla: 3");
      await p.click('#main [data-act="pf-clear"]'); await p.waitForTimeout(400);
      // ‹ from «Hamısı» = last week; the oldest week is 31.10–06.11 (‹ disabled there)
      await tap(p, '[data-act="pc-week"][data-n="-1"]');
      check(/Keçən həftə/.test(await label(p)), "‹ from «Hamısı» = last week: " + await label(p));
      for (let i = 0; i < 8; i++) if (!(await dis(p, -1))) await tap(p, '[data-act="pc-week"][data-n="-1"]');
      check((await label(p)) === "31 oktyabr – 6 noyabr 2026" && await dis(p, -1), "the oldest week: " + await label(p));
      check(/Seçilən həftədə ləğv olunan qəbul yoxdur/.test(await p.textContent("#plist")) && !(await p.locator("#plist .cstat").count()), "an empty week says so");
      // 320 px: the bar fits
      const ov = await p.evaluate(() => { const b = document.querySelector("#plist .pcweek"), m = document.getElementById("main"); return { bw: b.scrollWidth, cw: b.clientWidth, mw: m.scrollWidth, mc: m.clientWidth, r: b.getBoundingClientRect().right }; });
      check(ov.bw <= ov.cw + 1 && ov.mw <= ov.mc + 1 && ov.r <= 320, "fits 320 px: " + JSON.stringify(ov));
      // stays while switching tabs; not saved over a restart
      await tap(p, '[data-act="pc-week"][data-n="1"]'); const keep = await label(p);
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
      check((await label(p)) === keep, "kept across tabs: " + keep);
      await p.reload(); await openCancel(p);
      check(await pressedAll(p) === "true" && await cemi(p) === 8, "after a restart: «Hamısı»");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---- B: Wednesday 03.02.2027 (mid-week), Russian; December is outside the loaded window → loads with a note
  {
    const db = seed();
    db.appts.push(
      ap({ name: "Nur Yanvar Cümə", phone: P(), date: "2027-01-29", time: "12:00" }),   // last week (Friday)
      ap({ name: "Nur Yanvar Şənbə", phone: P(), date: "2027-01-30", time: "12:00" }),  // this week (Saturday)
      ap({ name: "Nur Dekabr", phone: P(), date: "2026-12-15", time: "12:00", follow: 1 }), // old: 12.12–18.12
      ap({ name: "Nur Dekabr2", phone: P(), date: "2026-12-18", time: "12:00" }),
    );
    let release; const gate = new Promise((r) => { release = r; });
    const s = await open(OWNER, { db, lang: "ru", clock: "2027-02-03T08:00:00Z" });
    try {
      const p = s.page;
      await p.route("**/rest/v1/appts?**", async (route) => { const u = decodeURIComponent(route.request().url()); if (/status=in\.\(cancel,noshow\)/.test(u) && /date=lt\./.test(u)) await gate; await route.fallback(); });
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(600);
      check((await p.$eval('#plist [data-act="pc-wall"]', (e) => e.textContent.trim())) === "Все" && /Выберите неделю/.test(await label(p)), "ru labels: " + await label(p));
      await tap(p, '[data-act="pc-week"][data-n="1"]');
      let lb = await label(p), t = await p.textContent("#plist");
      check(/Эта неделя/.test(lb) && /30 января – 5 февраля 2027|30 yanvar|января/.test(lb), "ru this week (Sat 30.01 – Fri 05.02): " + lb);
      check(/Nur Yanvar Şənbə/.test(t) && !/Nur Yanvar Cümə/.test(t), "mid-week: Saturday 30.01 is this week, Friday 29.01 is not");
      await tap(p, '[data-act="pc-week"][data-n="-1"]');
      check(/Прошлая неделя/.test(await label(p)) && /Nur Yanvar Cümə/.test(await p.textContent("#plist")), "ru last week has Friday 29.01");
      for (let i = 0; i < 6; i++) await tap(p, '[data-act="pc-week"][data-n="-1"]');   // 7 weeks back: 12.12–18.12
      lb = await label(p); t = await p.textContent("#plist");
      check(/^12–18 .* 2026$/.test(lb), "old week label: " + lb);
      check(/Загружаются отменённые за выбранную неделю/.test(t) && !/Nur Dekabr/.test(t) && !(await p.locator("#plist .cstat").count()), "loading note, no half list: " + t.slice(0, 200));
      release(); await p.waitForTimeout(1500);
      t = await p.textContent("#plist");
      check(/Nur Dekabr/.test(t) && /Nur Dekabr2/.test(t) && !/Загружаются/.test(t) && !/Nur Yanvar/.test(t), "loaded: the old week's bookings: " + t.slice(0, 300));
      check(JSON.stringify(await rows(p)) === JSON.stringify(["Nurlana,1,0,1"]), "table of the old week: " + JSON.stringify(await rows(p)));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { release(); await s.close(); }
  }
};
