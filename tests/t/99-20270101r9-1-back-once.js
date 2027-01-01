// 01.01.2027 (round 9): «back» and the history entries of an open «Qeydlər» folder.
// (1) our own history.back() has a limit of 1.5 s; the limit of an earlier one ended a later one still on its way, and the next redraw
//     went back a second time — out of the app (the browser left the page; seen in a long run of quick taps).
// (2) the widget's «+» over an open note of a folder, the new form closed with Android's «back»: the folder's entry stayed in the
//     history on the calendar and the next «back» did nothing.
const { open, check, seed, SPEC } = require("../lib");
const F1 = "f0000000-0000-4000-8000-000000000001", N1 = "f0000000-0000-4000-8000-000000000002";
const withNotes = () => { const db = seed(), at = new Date().toISOString();
  db.note_folders.push({ id: F1, owner: SPEC, name: "Gözdəymə", created_at: at, updated_at: at });
  db.notes.push({ id: N1, owner: SPEC, folder_id: F1, title: "Fələq", body: "De: Sığınıram", created_at: at, updated_at: at }); return db; };
const folder = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.click('#tabs [data-tab="notes"]'); await p.click('[data-act="nt-open"]');
  await p.waitForFunction(() => history.state && history.state.nf); await p.waitForTimeout(700);   /* not the second touch of a double tap */
  await p.click('[data-act="nt-view"]'); await p.waitForFunction(() => history.state && history.state.sheet); await p.waitForTimeout(800); };
module.exports = async () => {
  const s = await open(SPEC, { db: withNotes() });
  try { const p = s.page; await folder(p);
    // the steps are timed inside the page; from «hold» on a «back» is only counted — as on a slow phone, where it is still on its way
    const r = await p.evaluate(() => new Promise((res) => { const back = history.back.bind(history); let n = 0, hold = false, st = "";
      history.back = () => { if (hold) n++; else back(); };
      document.querySelector('#sheet [data-act="close"]').click();
      setTimeout(() => { st = JSON.stringify(history.state); hold = true; document.querySelector('[data-act="nt-back"]').click(); }, 1100);
      setTimeout(() => window.dispatchEvent(new Event("online")), 2100);
      setTimeout(() => { history.back = back; res({ n, st }); }, 2300); }));
    check(/nf/.test(r.st), "the note is closed, the folder's entry is there: " + r.st);
    check(r.n === 1, "leaving the folder goes back once, not out of the app: " + r.n); check(!s.errors.length, "no page errors: " + s.errors);
  } finally { await s.close(); }
  const w = await open(SPEC, { db: withNotes() });
  try { const p = w.page; await folder(p); const day = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
    await p.evaluate((d) => window.ruqyaOpen(d, true), day); await p.locator("#f-name").waitFor(); await p.waitForTimeout(1900);
    await p.evaluate(() => history.back()); await p.waitForFunction(() => document.getElementById("overlay").hidden); await p.waitForTimeout(900);
    const r = await p.evaluate(() => ({ st: history.state, tab: document.querySelector('#tabs [aria-current="page"]').dataset.tab }));
    check(r.tab === "day" && r.st === null, "on the calendar no folder's entry is left — «back» is not a dead one: " + JSON.stringify(r)); check(!w.errors.length, "no page errors: " + w.errors);
  } finally { await w.close(); }
};
