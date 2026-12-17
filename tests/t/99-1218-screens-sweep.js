// 18.12 (screens on the smallest phones, 320×568 / 360×640, Russian = the longest texts) — automatic layout checks for
// what the sweep found broken:
// 1) «Ümumi cədvəl» / «Xidmətlər üzrə» (stats, phone width): the names column is 84px with «nowrap» — a name like
//    «Nurlana İsmayılova» ran over the numbers of the next columns (text spilling out of its cell);
// 2) «İş qrafiki» window at 320 px in ru: «Понедельник» + two 84px time boxes did not fit — the end time stood past the
//    window's edge, the window scrolled sideways; the time boxes were bare 24px system ones (hard to hit);
// 3) a booking whose name has no spaces (40 letters): the window's title pushed «×» out of the screen and the window
//    scrolled sideways.
const L = require("../lib");
const { check } = L;
const LONG = "AbdurrahmanovaİlahəxanımqızıMəmmədovaa12";
async function clickVis(p, sel) {
  const ok = await p.evaluate((s) => { const e = Array.from(document.querySelectorAll(s)).filter((x) => x.getClientRects().length && !x.closest("#sheet"))[0]; if (e) { e.scrollIntoView({ block: "center" }); e.click(); return true; } return false; }, sel);
  check(ok, "no " + sel); await p.waitForTimeout(600);
}
// a vertical scroller that also scrolls sideways (sheet / main) — something is wider than the window
const sideways = (p) => p.evaluate(() => Array.from(document.querySelectorAll("#sheet, #main, body, html")).filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => (e.id || e.tagName) + " " + e.scrollWidth + ">" + e.clientWidth));
module.exports = async () => {
  const db = L.seed(), now = new Date().toISOString();
  db.staff[1].name = "Nurlana İsmayılova";
  for (let i = 1; i < 6; i++) db.appts.push({ id: L.uuid(), reader_id: L.R1, date: "2026-12-1" + i, time: "11:00", duration: 60, name: "Pasiyent " + i, phone: "050 300 00 0" + i, price: 50, share: 0, status: "paid", note: "", settled: false, service: "Ruqya", confirmed: true, place: "ofis", follow: 0, created_by: L.AGENT, created_at: "2026-12-1" + i + "T08:00:00Z", updated_at: now });
  db.appts.push({ id: L.uuid(), reader_id: L.R1, date: "2026-12-18", time: "14:00", duration: 90, name: LONG, phone: "+994 50 123 45 67", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
  const bad = [];
  for (const [w, h] of [[320, 568], [360, 640]]) {
    const s = await L.open(L.OWNER, { db: JSON.parse(JSON.stringify(db)), lang: "ru", viewport: { width: w, height: h }, clock: "2026-12-18T08:00:00Z", init: [() => { try { localStorage.setItem("ruqya.ntfask", "1"); } catch (e) {} }, null] });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      // 1) stats: no text spills out of a table cell
      await clickVis(p, '#tabs [data-tab="stats"]'); await clickVis(p, '#top [data-act="st-sec"][data-id="cmonth"]');
      const spill = await p.evaluate(() => Array.from(document.querySelectorAll("#main table td, #main table th")).filter((e) => e.getClientRects().length && !e.closest("tr.ok2") /* «Uğurlu seans» label row: over empty cells on purpose */ && getComputedStyle(e).overflowX === "visible" && e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent.trim()));
      check((await p.evaluate(() => document.querySelectorAll("#main table.stt.wide").length)) > 0, "the wide stats tables are shown");
      if (spill.length) bad.push(w + " stats: text runs out of its cell: " + spill.slice(0, 3).join(" | "));
      // 2) the working hours window
      await clickVis(p, '#tabs [data-tab="readers"]'); await clickVis(p, '[data-act="work"]');
      const wk = await p.evaluate(() => { const sh = document.querySelector("#sheet"), r = sh.getBoundingClientRect();
        return { out: Array.from(sh.querySelectorAll(".wkrow select")).filter((e) => e.getBoundingClientRect().right > r.right + 1).length,
          low: Array.from(sh.querySelectorAll(".wkrow select")).filter((e) => e.getBoundingClientRect().height < 32).length,
          cut: Array.from(sh.querySelectorAll(".wkrow .chkrow span")).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
          rows: sh.querySelectorAll(".wkrow").length }; });
      check(wk.rows === 7, "seven day rows in the working hours window");
      const sw = await sideways(p);
      if (wk.out || sw.length) bad.push(w + " working hours: " + wk.out + " time boxes past the window's edge; sideways " + sw.join(","));
      if (wk.low) bad.push(w + " working hours: " + wk.low + " time boxes lower than 32px");
      if (wk.cut.length) bad.push(w + " working hours: day names cut: " + wk.cut.join(","));
      await p.keyboard.press("Escape"); await p.waitForTimeout(400);
      // 3) a booking with a 40-letter name without spaces
      await clickVis(p, '#tabs [data-tab="patients"]'); await clickVis(p, '[data-act="p-sec"][data-id="conf"]');
      await clickVis(p, '#plist [data-act="view-appt"]');
      const t = await p.evaluate(() => { const h = document.querySelector("#sheet-title"), x = h && h.querySelector('[data-act="close"]'); const r = x && x.getBoundingClientRect(); return { name: h && h.textContent, x: r ? Math.round(r.right) : -1 }; });
      check(t.name && t.name.indexOf(LONG) >= 0, "the long-name booking is open: " + t.name);
      const sw3 = await sideways(p);
      if (t.x > w || t.x < 0 || sw3.length) bad.push(w + " booking window: × at " + t.x + "px of " + w + "; sideways " + sw3.join(","));
      check(!s.errors.length, "page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  check(!bad.length, "layout on small phones: " + bad.join(" ; "));
};
