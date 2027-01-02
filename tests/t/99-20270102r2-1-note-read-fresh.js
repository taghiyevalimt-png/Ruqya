// 02.01.2027: a specialist reads a note during a session, the phone sleeps, meanwhile he corrects the note on another phone: after waking
// the list behind had the new text, the open window kept the old one. The place in the text stays; a note deleted there stays readable.
const { open, check, seed, SPEC, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), at = "2027-01-10T08:00:00Z", F = uuid(), N = uuid(), long = (w) => Array.from({ length: 80 }, (x, i) => w + " " + i).join("\n");
  db.note_folders.push({ id: F, owner: SPEC, name: "Gözdəymə", created_at: at, updated_at: at });
  db.notes.push({ id: N, owner: SPEC, folder_id: F, title: "Fələq", body: long("köhnə"), created_at: at, updated_at: at });
  const s = await open(SPEC, { db, clock: "2027-01-20T09:10:00Z", viewport: { width: 390, height: 800 } }), p = s.page, w = (n) => p.waitForTimeout(n); p.setDefaultTimeout(8000);
  const act = async (q, ms = 600) => { await p.locator(q).first().waitFor({ state: "attached" }); await p.evaluate((q) => document.querySelector(q).click(), q); await w(ms); };
  const sheet = () => p.evaluate(() => document.querySelector("#overlay").hidden ? "" : document.querySelector("#sheet").textContent), top = () => p.evaluate(() => document.querySelector("#sheet").scrollTop);
  const hide = (h) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, h);
  let t = Date.parse("2027-01-20T09:10:00Z"); const sleep = async () => { await hide(true); await p.clock.setSystemTime(t += 40 * 60000); await hide(false); await w(1500); };
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await w(1000);
    await act('#tabs [data-tab="notes"]', 800); await act('[data-act="nt-open"]'); await act('[data-act="nt-view"]');
    await p.evaluate(() => { document.querySelector("#sheet").scrollTop = 500; }); const y = await top(); check(y > 300 && /köhnə 79/.test(await sheet()), "read, scrolled down: " + y);
    // nothing changed: the window is not touched
    await p.evaluate(() => { document.querySelector("#sheet .nttext").dataset.same = "1"; }); await sleep(); check(await p.locator('#sheet .nttext[data-same="1"]').count() === 1, "nothing changed: not drawn again");
    Object.assign(db.notes[0], { title: "Fələq surəsi", body: long("yeni"), updated_at: "2027-01-20T09:30:00Z" }); await sleep();
    check(/Fələq surəsi/.test(await sheet()) && /yeni 79/.test(await sheet()) && !/köhnə/.test(await sheet()), "the open window has the corrected text: " + (await sheet()).slice(0, 60));
    check(Math.abs(await top() - y) < 3, "the place stays: " + [y, await top()]);
    db.notes = []; await sleep(); check(/yeni 79/.test(await sheet()), "deleted there: what is being read stays");
    check(!s.errors.length, "no page errors: " + s.errors);
  } finally { await s.close(); }
};
