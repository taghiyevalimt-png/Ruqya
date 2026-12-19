// 19.12 (c5, round 9 review of F1/F2 on small phones):
// 1) «Ləğv olunanlar» week bar: the dates were «12 dekabr – 18 dekabr 2026» — at 360 px the year went to a 3rd line;
//    now «12–18 dekabr 2026» in one month (two months: as before), one line under «Keçən həftə» even at 320 px.
// 2) Statistika service hint: the chosen services in the order of the chips (not of the taps); a specialist (no hand
//    corrections in his table) sees only «Yalnız: …».
// 3) The week of «Ləğv olunanlar» is not handed to the next account after a sign-out.
const { open, check, seed, uuid, OWNER, AGENT, SPEC, R1 } = require("../lib");
const CR = "2026-12-19T06:00:00.000Z";
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-19", time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: CR, updated_at: CR }, o);
const ready = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1200); };
const openCancel = async (p) => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500); };
const label = (p) => p.$eval("#plist .pcweek .label", (e) => e.textContent.replace(/\s+/g, " ").trim());

module.exports = async () => {
  const db = seed();
  db.appts.push(ap({ name: "Nur A", phone: "050 300 00 11", date: "2026-12-13" }), ap({ name: "Nur B", phone: "050 300 00 12", date: "2026-12-01" }),
    ap({ name: "Mas", phone: "050 300 00 13", date: "2026-12-16", status: "wait", service: "Masaj" }));
  db.stat_edits.push({ id: uuid(), kind: "sales", per: "week", period_start: "2026-12-12", agent_id: AGENT, col: "a", value: 9, updated_by: OWNER, updated_at: "2026-12-17T06:00:00Z" });
  for (const w of [320, 360]) {
    const s = await open(OWNER, { db: JSON.parse(JSON.stringify(db)), clock: "2026-12-19T08:00:00Z", viewport: { width: w, height: 700 } });
    try {
      const p = s.page; await ready(p); await openCancel(p);
      await p.click('#plist [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(300);
      const lb = await label(p);
      check(/^Keçən həftə ?12–18 dekabr 2026$/.test(lb), w + ": short dates in one month: " + lb);
      const m = await p.$eval("#plist .pcweek .label .num", (e) => { const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).fontSize) * 1.25; return { h: r.height, lh, sw: e.scrollWidth, cw: e.parentNode.clientWidth }; });
      check(m.h < m.lh * 1.6 && m.sw <= m.cw + 1, w + ": the dates on one line: " + JSON.stringify(m));
      for (let i = 0; i < 2; i++) { await p.click('#plist [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(250); }
      check((await label(p)) === "28 noyabr – 4 dekabr 2026", w + ": two months stay long: " + await label(p));
      // the copy text keeps the full dates
      await p.click('#plist [data-act="pc-week"][data-n="1"]'); await p.click('#plist [data-act="pc-week"][data-n="1"]'); await p.waitForTimeout(300);
      if (w === 360) {
        // statistics hint: chip order, with hand corrections in the centre
        await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
        await p.click('#main [data-act="st-svc"][data-id="Masaj"]'); await p.waitForTimeout(400);
        await p.click('#main [data-act="st-svc"][data-id="Ruqya"]'); await p.waitForTimeout(400);
        const h = await p.$eval("#main .stsvcnote", (e) => e.textContent.trim());
        check(h === "Yalnız: Ruqya, Masaj · əl ilə düzəlişlər nəzərə alınmır", "hint in the chips' order: " + h);
        // sign out → the next account: «Hamısı» in «Ləğv olunanlar»
        await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.click('[data-act="logout"]'); await p.waitForTimeout(1200);
        s.ctl.uid = AGENT;
        await p.fill("#l-mail", "agent@x.az"); await p.fill("#l-pass", "x"); await p.click('[data-act="login"]'); await p.waitForTimeout(2500);
        await openCancel(p);
        const all = await p.$eval('#plist [data-act="pc-wall"]', (e) => e.getAttribute("aria-pressed"));
        check(all === "true", "the next account starts with «Hamısı»: " + all + " / " + await label(p));
      }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // a specialist: no corrections in his table — only «Yalnız: …»
  const s2 = await open(SPEC, { db: JSON.parse(JSON.stringify(db)), clock: "2026-12-19T08:00:00Z", viewport: { width: 360, height: 700 }, init: [() => { localStorage.setItem("ruqya.stsvc", '["Masaj"]'); }] });
  try {
    const p = s2.page; await ready(p); await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
    const h = await p.$eval("#main .stsvcnote", (e) => e.textContent.trim());
    check(h === "Yalnız: Masaj", "specialist hint: " + h);
    check(!s2.errors.length, "no page errors (specialist): " + s2.errors.join(" | "));
  } finally { await s2.close(); }
};
