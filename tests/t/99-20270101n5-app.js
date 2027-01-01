// 01.01.2027 «Qeydlər» and the rest of the app: the tab is only a specialist's and goes with the role and at sign-out;
// nothing is asked while it is closed (the tabs drawn ahead too); «back» in an open folder goes to the folders, not out
// of the app; a server without the tables says so in words; the bottom bar fits at 320 px.
const { open, check, seed, OWNER, AGENT, SPEC } = require("../lib");
const NOTES = '#tabs [data-tab="notes"]';
const ready = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1300); };
const asked = (s) => s.ctl.log.filter((x) => /\/rest\/v1\/(notes|note_folders)\b/.test(x)).length;
const txt = (p) => p.evaluate(() => document.getElementById("top").textContent + "|" + document.getElementById("main").textContent);
const F1 = "f0000000-0000-4000-8000-000000000001", N1 = "f0000000-0000-4000-8000-000000000002";
const withNotes = () => { const db = seed(), at = new Date().toISOString();
  db.note_folders.push({ id: F1, owner: SPEC, name: "Gözdəymə", created_at: at, updated_at: at });
  db.notes.push({ id: N1, owner: SPEC, folder_id: F1, title: "Fələq", body: "De: Sığınıram", created_at: at, updated_at: at }); return db; };
module.exports = async () => {
  // 1) not for an admin, an agent, a person waiting for a role
  for (const [who, name, pend] of [[OWNER, "the owner"], [AGENT, "an agent"], [AGENT, "one waiting for a role", 1]]) {
    const db = withNotes(); if (pend) db.staff.find((x) => x.id === AGENT).role = null;
    const s = await open(who, { db });
    try { await ready(s.page); check(await s.page.locator(NOTES).isHidden(), name + " has no «Qeydlər»"); check(!asked(s), name + ": nothing asked"); check(!s.errors.length, name + ": " + s.errors); } finally { await s.close(); }
  }
  // 2) the bar at 320 px
  for (const lang of ["", "ru"]) {
    const s = await open(SPEC, { db: withNotes(), lang, viewport: { width: 320, height: 640 } });
    try { const p = s.page; await ready(p);
      const r = await p.evaluate(() => { const q = (e) => e.getBoundingClientRect(), f = q(document.getElementById("fab"));
        return { bs: [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => ({ t: b.dataset.tab, l: q(b).left, r: q(b).right, h: q(b).height })), hid: document.getElementById("fab").hidden, l: f.left, r: f.right, w: document.documentElement.scrollWidth }; });
      const ts = r.bs.map((b) => b.t).join(); check(/readers,notes/.test(ts), "next to «Ayarlar»: " + ts);
      check(r.w <= 320 && r.bs.every((b) => b.r - b.l >= 34 && b.h >= 56 && b.l >= 0 && b.r <= 320), "the buttons fit: " + JSON.stringify(r));
      if (!r.hid) check(r.bs.every((b) => b.r <= r.l + 1 || b.l >= r.r - 1), "the + covers no button: " + JSON.stringify(r));
      for (const t of ts.split(",")) { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(250);
        check(await p.evaluate(() => { const b = document.querySelector('#tabs [aria-current="page"]'); return b.scrollWidth <= b.clientWidth + 1 && document.documentElement.scrollWidth <= 320; }), lang + " 320 px, " + t + ": nothing is cut"); }
      check(!s.errors.length, "no page errors: " + s.errors);
    } finally { await s.close(); }
  }
  // 3) closed: nothing is asked (also while the tabs are drawn ahead); «back»; the role; sign-out
  const s = await open(SPEC, { db: withNotes() });
  try { const p = s.page, top = () => p.evaluate(() => document.getElementById("top").textContent), st = () => p.evaluate(() => JSON.stringify(history.state));
    await ready(p); await p.waitForTimeout(11000); check(!asked(s), "a closed tab asks nothing: " + s.ctl.log.filter((x) => /note/.test(x)));
    await p.click(NOTES); await p.locator('[data-act="nt-open"]').waitFor(); await p.waitForTimeout(500);
    const n = asked(s); check(n === 3, "opened: the two lists and the one text: " + n);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click(NOTES); await p.waitForTimeout(900);
    check(asked(s) === n, "opened again within 30 s: nothing is asked"); check(/Gözdəymə/.test(await txt(p)), "the folders are there");
    // back: window → folder → folders
    await p.click('[data-act="nt-open"]'); await p.waitForTimeout(600); check(/nf/.test(await st()), "an open folder has its history entry");
    await p.click('[data-act="nt-view"]'); await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(500);
    check(await p.locator("#overlay").isHidden() && /Gözdəymə/.test(await top()), "back closes the window, the folder stays");
    await p.click('[data-act="nt-view"]'); await p.waitForTimeout(500); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(600); check(/nf/.test(await st()) && /Gözdəymə/.test(await top()), "× too");
    await p.goBack(); await p.waitForTimeout(500); check(/Qeydlər/.test(await top()) && await p.locator('[data-act="nt-open"]').count() === 1, "back in a folder: the folders");
    check(await st() === "null", "no entry left: " + await st());
    await p.click('[data-act="nt-open"]'); await p.waitForTimeout(600); await p.click('[data-act="nt-back"]'); await p.waitForTimeout(500); check(await st() === "null", "‹ takes the entry away: " + await st());
    await p.click('[data-act="nt-open"]'); await p.waitForTimeout(600); await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(600); check(await st() === "null", "another tab: the next «back» is not a dead one");
    await p.click(NOTES); await p.waitForTimeout(900); check(/nf/.test(await st()) && /Gözdəymə/.test(await top()), "and the folder is open again on return");
    // a window typed in, then the role is taken: the window and the tab go, the app works
    await p.click('[data-act="nt-new"]'); await p.waitForTimeout(500); await p.fill("#nt-title", "Yarımçıq");
    s.db.staff.find((x) => x.id === SPEC).role = "agent"; await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(1800);
    check(await p.locator("#overlay").isHidden() && await p.locator(NOTES).isHidden(), "no more a specialist: the window and the tab are gone");
    check(await p.evaluate(() => document.querySelector('#tabs [aria-current="page"]').dataset.tab) === "day", "the calendar instead"); check(await st() === "null", "history clean");
    s.db.staff.find((x) => x.id === SPEC).role = "specialist"; await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(1800);
    check(await p.locator(NOTES).isVisible(), "a specialist again: the tab is back"); await p.click(NOTES); await p.waitForTimeout(700); check(/Yarımçıq/.test(await txt(p)), "what was typed is kept");
    // sign-out, an agent signs in
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.waitForTimeout(300); await p.click('[data-act="logout"]');
    for (let i = 0; i < 2 && !(await p.locator("#l-mail").count()); i++) { await p.waitForTimeout(900); if (!(await p.locator("#l-mail").count())) await p.click('[data-act="logout"]').catch(() => {}); }
    await p.locator("#l-mail").waitFor({ timeout: 5000 }); check(await p.evaluate(() => !localStorage.getItem("ruqya.notes.v1")), "the copy goes at sign-out");
    await p.fill("#l-mail", "agent@x.az"); await p.fill("#l-pass", "x"); await p.click('[data-act="login"]'); await ready(p);
    check(await p.locator(NOTES).isHidden(), "the next person, an agent: no tab"); check(!s.errors.length, "no page errors: " + s.errors);
  } finally { await s.close(); }
  // 4) a server without the tables
  const db = seed(); delete db.notes; delete db.note_folders; const o = await open(SPEC, { db });
  try { const p = o.page; await ready(p); await p.click(NOTES); await p.waitForTimeout(900); check(/hələ işə salınmayıb/.test(await txt(p)), "said in words: " + await txt(p));
    for (const t of ["day", "stats", "patients", "readers"]) { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(300); check((await p.evaluate(() => document.getElementById("main").textContent.length)) > 20, t + " works"); }
    check(!o.errors.length, "no page errors: " + o.errors); } finally { await o.close(); }
};
