// 02.01.2027: on a slow line the note's window is closed while it is being saved and the note is opened to read: «Yadda saxlanıldı» came,
// but the open window kept the text from before the save.
const { open, check, seed, SPEC, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), at = "2027-01-10T08:00:00Z", F = uuid(), N = uuid();
  db.note_folders.push({ id: F, owner: SPEC, name: "Gözdəymə", created_at: at, updated_at: at }); db.notes.push({ id: N, owner: SPEC, folder_id: F, title: "Fələq", body: "köhnə mətn", created_at: at, updated_at: at });
  const s = await open(SPEC, { db, clock: "2027-01-20T09:10:00Z" }), p = s.page; p.setDefaultTimeout(8000);
  const act = async (q, ms = 700) => { await p.locator(q).first().waitFor({ state: "attached" }); await p.evaluate((q) => document.querySelector(q).click(), q); await p.waitForTimeout(ms); };
  const text = () => p.evaluate(() => document.querySelector("#overlay").hidden ? "" : document.querySelector("#sheet").textContent);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000); await act('#tabs [data-tab="notes"]', 900); await act('[data-act="nt-open"]'); await act('[data-act="nt-view"]'); await act('[data-act="nt-edit"]');
    await p.fill("#nt-body", "yeni mətn قُلْ أَعُوذُ"); let go; const gate = new Promise((r) => { go = r; });
    await p.route("**/rest/v1/notes*", async (r) => { if (r.request().method() === "PATCH") await gate; await r.fallback(); });
    await act('[data-act="nt-save"]', 300); await act('#sheet [data-act="close"]'); await act('[data-act="nt-view"]'); check(/köhnə/.test(await text()), "not saved yet: the old text");
    go(); await p.waitForTimeout(1200); check(/^yeni/.test(db.notes[0].body), "saved on the server");
    check(/yeni mətn/.test(await text()) && !/köhnə/.test(await text()), "the open window has the saved text: " + await text());
    check(!s.errors.length, "page errors: " + s.errors);
  } finally { await s.close(); }
};
