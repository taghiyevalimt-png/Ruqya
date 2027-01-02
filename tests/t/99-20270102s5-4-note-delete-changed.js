// 02.01.2027: a note open for reading here is corrected on the other phone; «Sil» here deleted the new text, which nobody had seen on this
// phone (a folder with unseen notes already asked again). Now the new text is shown and «Sil» is asked anew.
const { open, check, seed, SPEC, uuid } = require("../lib");
module.exports = async () => {
  const at = "2027-01-10T08:00:00Z";
  for (const lang of ["", "ru"]) {
    const db = seed(), F = uuid(), mk = (title) => { const n = { id: uuid(), owner: SPEC, folder_id: F, title, body: "köhnə mətn", created_at: at, updated_at: at }; db.notes.push(n); return n; };
    db.note_folders.push({ id: F, owner: SPEC, name: "Gözdəymə", created_at: at, updated_at: at }); const A = mk("Aaa"); mk("Bbb"); const C = mk("Ccc");
    const s = await open(SPEC, { db, lang, clock: "2027-01-20T09:10:00Z" }), p = s.page; p.setDefaultTimeout(8000);
    const act = async (q, ms = 750) => { await p.locator(q).first().waitFor({ state: "attached" }); await p.evaluate((q) => document.querySelector(q).click(), q); await p.waitForTimeout(ms); };
    const del = async () => { await act('#sheet [data-act="nt-del"]'); await act('#sheet [data-act="nt-del"]', 1000); }, card = (n) => '[data-act="nt-view"][data-id="' + n.id + '"]', open_ = () => p.evaluate(() => !document.querySelector("#overlay").hidden);
    const has = (n) => db.notes.some((x) => x.id === n.id);
    try {
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000); await act('#tabs [data-tab="notes"]', 900); await act('[data-act="nt-open"]');
      await act(card(A)); Object.assign(A, { body: "BAŞQA TELEFONDA YAZILAN", updated_at: "2027-01-20T09:20:00Z" }); await del();
      check(has(A), "the text nobody has seen here is not deleted");
      const t = await p.evaluate(() => [document.querySelector("#sheet .nttext").textContent, document.querySelector("#nt-err").hidden, document.querySelector("#nt-err").textContent]);
      check(t[0] === "BAŞQA TELEFONDA YAZILAN" && !t[1] && (lang ? /^Не удалено/ : /^Silinmədi/).test(t[2]), "the new text and why: " + JSON.stringify(t));
      await del(); check(!has(A) && !await open_(), "asked again: deleted");
      // deleted there already, and an ordinary one: as before
      await act(card(C)); db.notes = db.notes.filter((x) => x.id !== C.id); await del(); check(!await open_() && await p.locator(card(C)).count() === 0, "already deleted there: the window closes");
      await act('[data-act="nt-view"]'); await del(); check(!db.notes.length && !await open_(), "an unchanged note is deleted");
      check(!s.errors.length, "page errors: " + s.errors);
    } finally { await s.close(); }
  }
};
