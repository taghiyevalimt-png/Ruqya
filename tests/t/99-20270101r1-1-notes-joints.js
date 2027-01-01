// 01.01.2027 «Qeydlər», where the parts meet: a new note whose answer was lost, closed and then opened through the note itself, could not be
// saved at all (an empty time in the request); «Dəyiş» of a note deleted on another phone did nothing; the 101st folder was answered with
// «delete notes»; zooming with the fingers squeezed the open note to a strip, as if a keyboard had come.
const { open, check, seed, SPEC, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), at = new Date(Date.now() - 9e6).toISOString(), F = uuid(), N = uuid(), hooks = {};
  for (let i = 0; i < 100; i++) db.note_folders.push({ id: i ? uuid() : F, owner: SPEC, name: "Qovluq " + i, created_at: at, updated_at: at });
  db.notes.push({ id: N, owner: SPEC, folder_id: F, title: "Silinən", body: "x", created_at: at, updated_at: at });
  const s = await open(SPEC, { db, hooks, viewport: { width: 390, height: 800 }, touch: true }), p = s.page, w = (n) => p.waitForTimeout(n); p.setDefaultTimeout(8000);
  const err = () => p.evaluate(() => { const e = document.querySelector("#nt-err"); return e && !e.hidden ? e.textContent : ""; });
  const act = async (q, ms = 600) => { await p.locator(q).first().waitFor({ state: "attached" }); await p.evaluate((q) => document.querySelector(q).click(), q); await w(ms); };
  const again = async () => { await p.evaluate(() => window.dispatchEvent(new Event("online"))); await w(1500); };
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await w(1200); await act('#tabs [data-tab="notes"]', 900);
    // the 101st folder
    await act(".ntnew"); await p.fill("#nt-name", "Yüz birinci"); await act('[data-act="nt-fsave"]', 900);
    check(/100 qovluq/.test(await err()) && db.note_folders.length === 100, "too many folders: it says what to delete: " + await err()); await act('#sheet [data-act="close"]');
    // as the real server: an empty time is no time (22007)
    await p.route(/rest\/v1\/notes\?.*updated_at=eq\.(&|$)/, (r) => r.fulfill({ status: 400, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify({ code: "22007", message: "invalid input syntax for type timestamp with time zone: \"\"" }) }));
    await act('[data-act="nt-open"][data-id="' + F + '"]');
    hooks.before = (t, m, rows) => { if (t !== "notes" || m !== "POST") return null; hooks.before = null; rows.forEach((r) => db.notes.push(r)); return { status: 504, body: { message: "lost" } }; };
    await act('[data-act="nt-new"]'); await p.fill("#nt-title", "İtən"); await p.fill("#nt-body", "bir"); await act('[data-act="nt-save"]', 900); check(/Yadda saxlanmadı/.test(await err()), "the answer is lost");
    await p.fill("#nt-body", "bir iki"); await act('#sheet [data-act="close"]'); await again();
    const row = () => db.notes.find((x) => x.title === "İtən");
    await act('[data-act="nt-view"][data-id="' + row().id + '"]'); await act('#sheet [data-act="nt-edit"]'); check(await p.inputValue("#nt-body") === "bir iki", "the typed text is there");
    await act('[data-act="nt-save"]', 1000); check(row().body === "bir iki" && !await p.locator("#nt-body").count(), "saved at once: " + row().body + " / " + await err());
    check(!await p.evaluate(() => localStorage.getItem("ruqya.ndraft.v1")) && db.notes.filter((x) => x.title === "İtən").length === 1, "one note, no draft left");
    // deleted on another phone while it is being read
    await act('[data-act="nt-view"][data-id="' + N + '"]'); db.notes = db.notes.filter((x) => x.id !== N); await again(); await act('#sheet [data-act="nt-edit"]');
    check(/artıq silinib/.test(await err()), "«Dəyiş» says that the note is gone: " + await err()); await act('#sheet [data-act="close"]');
    // zoomed with the fingers
    await act('[data-act="nt-view"]', 900); const box = () => p.evaluate(() => { const e = document.querySelector("#sheet"); return { h: e.offsetHeight, css: e.style.marginBottom + e.style.maxHeight, z: visualViewport.scale }; }), b0 = await box();
    const c = await p.context().newCDPSession(p); await c.send("Input.synthesizePinchGesture", { x: 200, y: 300, scaleFactor: 1.6 }); await w(400); const b1 = await box();
    check(b1.z > 1.3 && b1.h === b0.h && !b1.css, "zoomed: the window keeps its size: " + JSON.stringify([b0, b1]));
    check(!s.errors.length, "no page errors: " + s.errors);
  } finally { await s.close(); }
};
