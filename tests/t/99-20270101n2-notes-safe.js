// 01.01.2027 (owner): «Qeydlər» — nothing typed is lost and nothing is said untrue: no internet, a lost answer, a slow server, the window closed
// with × / «back» / sign-out while typing or saving, two phones of one person, an expired sign-in, the role taken away, full storage.
const { open, check, seed, SPEC, AGENT, uuid, tokenKey } = require("../lib");
module.exports = async () => {
  const bad = [], ok = (c, m) => { if (process.env.SOFT) { if (!c) { bad.push(m); console.log("  -", m); } } else check(c, m); };
  const db = seed(), F = uuid(), at = (n) => new Date(Date.now() - n * 1000).toISOString(), hooksA = {}, hooksB = {};
  const folder = (name) => { const id = uuid(); db.note_folders.push({ id, owner: SPEC, name, created_at: at(99), updated_at: at(99) }); return id; };
  const note = (f, title, body) => { const id = uuid(); db.notes.push({ id, owner: SPEC, folder_id: f, title, body, created_at: at(90), updated_at: at(90) }); return id; };
  db.note_folders.push({ id: F, owner: SPEC, name: "Gözdəymə", created_at: at(99), updated_at: at(99) });
  const N1 = note(F, "Fələq", "köhnə mətn"), row = (id) => db.notes.find((x) => x.id === id), by = (t) => db.notes.filter((x) => x.title === t);
  const vp = { width: 390, height: 800 };
  const a = await open(SPEC, { db, viewport: vp, hooks: hooksA, rt: true }), b = await open(SPEC, { db, viewport: vp, hooks: hooksB });
  const p = a.page, q = b.page; p.setDefaultTimeout(8000); q.setDefaultTimeout(8000);
  const W = (x, ms) => x.waitForTimeout(ms);
  const shown = (x) => x.evaluate(() => { const o = document.querySelector("#overlay"); return o && !o.hidden ? document.querySelector("#sheet").textContent : ""; });
  const err = (x) => x.evaluate(() => { const e = document.querySelector("#nt-err"); return e && !e.hidden ? e.textContent : ""; });
  const main = (x) => x.evaluate(() => document.querySelector("#main").textContent);
  const drafts = (x) => x.evaluate(() => JSON.parse(localStorage.getItem("ruqya.ndraft.v1") || "[]"));
  const ready = async (x) => { await x.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await W(x, 1200); await x.click('#tabs [data-tab="notes"]'); await W(x, 700); };
  const fresh = async (x) => { await x.reload(); await ready(x); };
  const act = async (x, s, ms = 600) => { await x.evaluate((s) => document.querySelector(s).click(), s); await W(x, ms); };
  const inF = async (x, f = F) => { if (await x.locator('#top [data-act="nt-back"]').count()) await act(x, '#top [data-act="nt-back"]', 200); await act(x, '[data-act="nt-open"][data-id="' + f + '"]', 300); };
  const edit = async (x, id) => { await act(x, '[data-act="nt-view"][data-id="' + id + '"]', 400); await act(x, '#sheet [data-act="nt-edit"]', 500); };
  const save = async (x, ms = 800) => { await x.click('#sheet [data-act="nt-save"]'); await W(x, ms); };
  const drop = async (x) => { await act(x, '#sheet [data-act="close"]', 500); await x.evaluate(() => localStorage.removeItem("ruqya.ndraft.v1")); await act(x, '#tabs [data-tab="day"]', 200); await act(x, '#tabs [data-tab="notes"]', 300); };
  // the server keeps the change but its answer never comes
  const lose = (h) => { h.before = (t, m, rows, ex) => { if (t !== "notes") return null; h.before = null; rows.forEach((r, i) => { if (m === "POST") db.notes.push(r); else Object.assign(ex[i], r); }); return { status: 504, body: { message: "lost" } }; }; };
  const slow = async (x, ms, re = /rest\/v1\/note/) => x.route(re, async (r) => { if (r.request().method() === "GET" || r.request().method() === "OPTIONS") return r.fallback(); await new Promise((f) => setTimeout(f, ms)); return r.fallback().catch(() => {}); });
  try {
    await ready(p); await ready(q); await inF(p); await inF(q);

    // 1. a slow server: letters typed while it saves would have gone with the window
    await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Yavaş"); await p.fill("#nt-body", "bir"); await slow(p, 1500);
    await save(p, 200); await p.evaluate(() => document.querySelector("#nt-body").focus()); await p.keyboard.type(" iki"); const typed = await p.evaluate(() => document.querySelector("#nt-body").value); await W(p, 2200);
    ok(by("Yavaş").length === 1 && by("Yavaş")[0].body === typed.trim() || (await drafts(p)).some((d) => d.body === typed), "what stood in the window when it closed is saved: " + typed + " / " + JSON.stringify(by("Yavaş").map((x) => x.body)));
    // closed with «back» while it is saved: saved all the same, no «unsaved» left
    await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Geri"); await p.fill("#nt-body", "mətn"); await save(p, 100); await p.goBack(); await W(p, 300); ok(await shown(p) === "", "«back» closes the window");
    await W(p, 2000); ok(by("Geri").length === 1 && !(await drafts(p)).length && /Geri/.test(await main(p)) && !/Yadda saxlanmayan/.test(await main(p)), "saved behind the closed window");
    await p.unroute(/rest\/v1\/note/);

    // 2. «back» / × with something typed: it says so and the box is there at once
    await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Yarımçıq"); await p.goBack(); await W(p, 500);
    ok(/Yadda saxlanmayan qeyd: Yarımçıq/.test(await main(p)), "the unsaved note is offered at once after «back»");
    ok(/Yazılanlar saxlanıldı/.test(await p.evaluate(() => (document.querySelector("#toast.on") || {}).textContent || "")), "and it is said");
    await act(p, '[data-act="nt-dopen"]'); ok(await p.inputValue("#nt-title") === "Yarımçıq", "opened again"); await save(p); ok(by("Yarımçıq").length === 1 && !(await drafts(p)).length, "and saved, no draft left");

    // 3. the answer is lost: a new note once, a changed note without «changed on another phone»
    lose(hooksA); await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "İtən"); await p.fill("#nt-body", "1"); await save(p); ok(/Yadda saxlanmadı/.test(await err(p)), "an error, the window stays");
    await p.fill("#nt-body", "2"); await save(p); ok(by("İtən").length === 1 && by("İtən")[0].body === "2" && await shown(p) === "", "pressed again: one note, the last text");
    lose(hooksA); await edit(p, N1); await p.fill("#nt-body", "yeni 1"); await save(p); ok(/Yadda saxlanmadı/.test(await err(p)), "changed, the answer lost");
    await p.fill("#nt-body", "yeni 2"); await save(p); ok(!/başqa telefonda/.test(await err(p)) && row(N1).body === "yeni 2" && await shown(p) === "", "our own lost save is no change of another phone: " + await err(p));
    lose(hooksA); await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Çatıb"); await save(p); await act(p, '#sheet [data-act="close"]'); await fresh(p);
    ok(by("Çatıb").length === 1 && !/Yadda saxlanmayan/.test(await main(p)), "what is on the server is not «unsaved» after a restart"); await p.evaluate(() => localStorage.removeItem("ruqya.ndraft.v1")); await fresh(p); await inF(p);

    // 4. two phones: changed there, deleted there
    await edit(q, N1).catch(() => {}); await q.fill("#nt-body", "B yazdı"); await save(q); if (/başqa telefonda/.test(await err(q))) await save(q); ok(row(N1).body === "B yazdı", "phone B saved");
    await edit(p, N1); ok(await p.inputValue("#nt-body") === "yeni 2", "phone A still has the older text"); await p.fill("#nt-body", "A yazdı");
    await p.dblclick('#sheet [data-act="nt-save"]'); await W(p, 1200);
    row(N1).body = "B yenə"; row(N1).updated_at = new Date().toISOString(); await save(p); ok(row(N1).body === "B yenə" && /başqa telefonda/.test(await err(p)), "changed there once more: asked again"); await save(p); ok(row(N1).body === "A yazdı", "then ours stays");
    await edit(p, N1); await p.fill("#nt-body", "silinəndən sonra"); db.notes = db.notes.filter((x) => x.id !== N1); await save(p); ok(/silinib/.test(await err(p)), "deleted there"); await save(p); ok(by("Fələq").length === 1 && by("Fələq")[0].body === "silinəndən sonra", "created anew");

    // 5. the folder deleted on the other phone: the text can be saved in another folder
    const F2 = folder("Sehr"); await fresh(p); await inF(p, F2); await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Köçən"); await p.fill("#nt-body", "uzun dua"); db.note_folders = db.note_folders.filter((x) => x.id !== F2);
    hooksA.before = (t, m) => t === "notes" && m === "POST" ? { status: 409, body: { code: "23503", message: "violates foreign key" } } : null; await save(p, 1200); hooksA.before = null;
    ok(/qovluq artıq silinib/.test(await err(p)), "the folder is gone"); await act(p, '#sheet [data-act="close"]'); await inF(p); await act(p, '[data-act="nt-dopen"]'); await save(p);
    ok(by("Köçən").length === 1 && by("Köçən")[0].folder_id === F && by("Köçən")[0].body === "uzun dua", "«Geri aç» in another folder saves it there");
    // a folder with notes written there meanwhile is not deleted unseen
    const F3 = folder("Cin"); note(F3, "bir", "1"); await fresh(p); await inF(p, F3); const N3 = note(F3, "başqa telefondan", "2");
    await act(p, '#top [data-act="nt-fold"]'); await p.click('#sheet [data-act="nt-fdel"]'); await W(p, 700); await p.click('#sheet [data-act="nt-fdel"]'); await W(p, 800);
    ok(row(N3) && /başqa telefonda/.test(await err(p)), "a note written there since is not deleted unseen: " + await err(p)); await p.click('#sheet [data-act="nt-fdel"]').catch(() => {}); await W(p, 700); ok(!db.note_folders.some((x) => x.id === F3), "then it is");
    db.notes = db.notes.filter((x) => x.folder_id !== F3);

    // 6. deleting without an answer says so
    await inF(p); const NG = by("Geri")[0].id; await act(p, '[data-act="nt-view"][data-id="' + NG + '"]'); await p.click('#sheet [data-act="nt-del"]'); await W(p, 700); a.ctl.failWrite = "net"; await p.click('#sheet [data-act="nt-del"]'); await W(p, 700);
    ok(/Silinmədi/.test(await err(p)) && row(NG), "not deleted, and it is said: " + await err(p)); await act(p, '#sheet [data-act="close"]');

    // 7. a redraw and changes from other phones leave the window and the text alone; the role taken away closes it and keeps the text
    await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Yazılır"); await p.evaluate(() => document.querySelector("#nt-body").focus()); await p.keyboard.type("bir ");
    for (const x of db.appts.slice(0, 1)) a.ctl.rt("UPDATE", "appts", Object.assign(x, { note: "n", updated_at: new Date().toISOString() }), { id: x.id }); await W(p, 1500); await p.keyboard.type("iki");
    ok(await p.inputValue("#nt-body") === "bir iki" && await p.evaluate(() => document.activeElement.id) === "nt-body", "typing goes on through changes from others");
    const me = db.staff.find((x) => x.id === SPEC), old = { ...me }; me.role = "agent"; a.ctl.rt("UPDATE", "staff", me, old); await W(p, 1800);
    ok(await shown(p) === "" && /Rolunuz dəyişib/.test(await p.evaluate(() => document.body.innerText)) && !await p.locator('#tabs [data-tab="notes"]').isVisible(), "no specialist any more: the window closes and says why");
    me.role = "specialist"; a.ctl.rt("UPDATE", "staff", me, { ...me, role: "agent" }); await W(p, 1800); await act(p, '#tabs [data-tab="notes"]'); ok(/Yadda saxlanmayan qeyd: Yazılır/.test(await main(p)) && (await drafts(p))[0].body === "bir iki", "the text is kept for him"); await p.evaluate(() => localStorage.removeItem("ruqya.ndraft.v1")); await fresh(p);

    // 8. no internet: the copy is read, a draft is kept and opened before the list came
    await inF(p); await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Oflayn"); await p.fill("#nt-body", "x"); a.ctl.offline = true; await a.context.setOffline(true); await W(p, 300); await save(p, 400); ok(/Yadda saxlanmadı/.test(await err(p)), "offline: an error");
    await act(p, '#sheet [data-act="close"]'); await act(p, '[data-act="nt-view"]'); ok((await shown(p)).length > 5, "notes are read without internet"); await act(p, '#sheet [data-act="close"]'); await a.context.setOffline(false); a.ctl.offline = false;
    await p.evaluate(() => localStorage.removeItem("ruqya.notes.v1")); await p.route(/rest\/v1\/note/, (r) => r.request().method() === "GET" ? r.abort() : r.fallback()); await fresh(p);
    await act(p, '[data-act="nt-dopen"]'); await save(p); ok(by("Oflayn").length === 1 && by("Oflayn")[0].folder_id === F, "a draft is saved before the list has come: " + await err(p));
    ok(!await p.evaluate(() => localStorage.getItem("ruqya.notes.v1")), "a list never read is not kept as the whole copy"); await p.unroute(/rest\/v1\/note/); await fresh(p); await inF(p); ok(/Oflayn/.test(await main(p)) && /Yavaş/.test(await main(p)), "all notes again");

    // 9. full storage: what is typed is kept, the copies give way
    await p.evaluate(() => { let c = "x".repeat(1 << 20); for (let i = 0; c.length > 20; i++) { try { localStorage.setItem("fill" + i, c); } catch (e) { c = c.slice(c.length >> 1); } } });
    await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Dolu"); await p.fill("#nt-body", "d".repeat(300)); await W(p, 600); ok((await drafts(p)).some((d) => d.title === "Dolu"), "kept with the storage full"); await p.evaluate(() => Object.keys(localStorage).filter((k) => /^fill/.test(k)).forEach((k) => localStorage.removeItem(k))); await drop(p);

    // 10. signed out while it saves: the answer of his note does not write into the phone of the next person; typing just before is kept
    await fresh(p); await inF(p); await slow(p, 1500, /rest\/v1\/notes/); await act(p, '[data-act="nt-new"]'); await p.fill("#nt-title", "Çıxışda"); await save(p, 100);
    await p.evaluate((k) => { localStorage.removeItem(k); dispatchEvent(new StorageEvent("storage", { key: k, newValue: null })); }, tokenKey); await W(p, 2300);
    ok(by("Çıxışda").length === 1 && !await p.evaluate(() => localStorage.getItem("ruqya.notes.v1")) && !(await drafts(p)).length, "after the sign-out no copy of the notes comes back: " + await p.evaluate(() => (localStorage.getItem("ruqya.notes.v1") || "").slice(0, 80)));
    await p.unroute(/rest\/v1\/notes/);
    // the sign-in runs out on phone B in the middle of a word
    await inF(q); await act(q, '[data-act="nt-new"]'); await q.evaluate(() => document.querySelector("#nt-title").focus()); await q.keyboard.type("Girişsiz"); b.ctl.expired = true; b.ctl.authDown = true; await q.evaluate(() => { const t = document.querySelector("#nt-body"); t.value = "son sözlər"; document.querySelector('#sheet [data-act="nt-save"]').click(); t.value = "son sözlər və"; });
    await W(q, 1500); ok(await q.locator("#l-mail").count() === 1, "the sign-in screen"); ok((await drafts(q)).some((d) => d.title === "Girişsiz" && /son sözlər/.test(d.body)), "the text is kept: " + JSON.stringify(await drafts(q)));
    b.ctl.expired = b.ctl.authDown = false; const login = async (m) => { await q.fill("#l-mail", m); await q.fill("#l-pass", "x"); await q.click('[data-act="login"]'); await q.locator("#tabs:not([hidden])").waitFor(); await W(q, 1500); };
    await login("agent@ruqya.az"); ok(!/Girişsiz/.test(await q.evaluate(() => document.body.innerText)) && !await q.locator('#tabs [data-tab="notes"]').isVisible(), "another person on this phone sees nothing of it");
    await act(q, '#tabs [data-tab="readers"]'); await act(q, '#top [data-act="set-sec"][data-id="acc"]'); await act(q, '#main [data-act="logout"]', 1200); await login("spec@ruqya.az"); await act(q, '#tabs [data-tab="notes"]', 900); ok(/Yadda saxlanmayan qeyd: Girişsiz/.test(await main(q)), "he finds it after signing in again");
    // 7 days unused: the copy for reading goes too, the text typed stays
    ok(!!await q.evaluate(() => localStorage.getItem("ruqya.notes.v1")), "the copy is there"); await q.evaluate(() => localStorage.setItem("ruqya.seen", String(Date.now() - 8 * 864e5))); await q.reload(); await W(q, 1500);
    ok(!await q.evaluate(() => localStorage.getItem("ruqya.notes.v1")) && (await drafts(q)).length === 1, "signed out after 7 days: no copy of the notes, the typed one is kept");
    ok(!a.errors.length && !b.errors.length, "no page errors: " + a.errors.concat(b.errors).join(" | "));
    if (bad.length) throw new Error(bad.length + " soft failures");
  } finally { await a.close(); await b.close(); }
};
