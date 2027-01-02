// 02.01.2027: «overflow-wrap:anywhere» is unknown to Safari before 15.4 (iPhone 5s / 6: iOS 12) and to WebViews before Chrome 80: the whole
// line was dropped, a name or a note's title written without spaces did not wrap, and «Pasiyentlər» and «Qeydlər» scrolled sideways (the
// names and the «›» of every card stood past the screen's edge). Each such line has «break-word» before it now.
const { open, check, seed, SPEC, R1, AGENT, uuid } = require("../lib");
const LONG = "AbdurrahmanovaİlahəxanımqızıMəmmədovaaUzun", CLOCK = "2027-01-20T09:10:00Z", at = "2027-01-19T08:00:00Z";
const old = (css) => css.replace(/([{;])\s*(overflow-wrap\s*:\s*anywhere|content-visibility\s*:[^;}]*)\s*(?=[;}])/g, "$1");   // what such a browser makes of the style sheet
module.exports = async () => {
  const db = seed(), F = uuid(), bad = [];
  db.appts = [{ ...db.appts[0], id: uuid(), reader_id: R1, date: "2027-01-20", time: "10:00", name: LONG, phone: "050 999 88 77", created_by: AGENT, created_at: at }];
  db.note_folders.push({ id: F, owner: SPEC, name: LONG, created_at: at, updated_at: at });
  db.notes.push({ id: uuid(), owner: SPEC, folder_id: F, title: LONG, body: LONG, created_at: at, updated_at: at });
  const s = await open(SPEC, { db, clock: CLOCK, viewport: { width: 320, height: 568 } }), p = s.page; p.setDefaultTimeout(8000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    const n = await p.evaluate((f) => { const g = eval("(" + f + ")"); let n = 0; document.querySelectorAll("style").forEach((e) => { const t = g(e.textContent); if (t !== e.textContent) { n++; e.textContent = t; } }); return n; }, old.toString()).catch((e) => String(e));
    check(n >= 1, "the style sheet as an old browser reads it: " + n);
    const act = async (q) => { await p.locator(q).first().waitFor({ state: "attached" }); await p.evaluate((q) => document.querySelector(q).click(), q); await p.waitForTimeout(800); };
    const look = async (name, what) => {
      await p.locator(what).filter({ hasText: LONG }).first().waitFor({ state: "attached" }); await p.waitForTimeout(300);
      const r = await p.evaluate(([w, what]) => { const o = []; document.querySelectorAll("#main,#top,#sheet").forEach((e) => { if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1) o.push("#" + e.id + " +" + (e.scrollWidth - e.clientWidth)); }); return [o, [...document.querySelectorAll(what)].filter((e) => e.textContent.includes(w)).length]; }, [LONG, what]);
      check(r[1] > 0, name + ": the long word is on the screen"); if (r[0].length) bad.push(name + " " + r[0]);
    };
    await act('#tabs [data-tab="patients"]'); await look("Pasiyentlər", "#main b");
    await act('#tabs [data-tab="notes"]'); await look("the folders", "#main .ntcard");
    await act('[data-act="nt-open"]'); await look("the notes of a folder", "#main .ntcard");
    await act('[data-act="nt-view"]'); await look("an open note", "#sheet"); await act('#sheet [data-act="close"]');
    await act('#tabs [data-tab="day"]'); await act('[data-act="view"][data-id="list"]'); await look("the list of a day", "#main .card");
    check(!bad.length, "scrolls sideways on an old iPhone: " + bad.join("; "));
    check(!s.errors.length, "no page errors: " + s.errors);
  } finally { await s.close(); }
};
