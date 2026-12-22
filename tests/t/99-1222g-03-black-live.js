// 22.12: «Qara siyahı» between phones: a block that comes while the booking form is open; one the phone has not heard of yet
// (the server refuses: the same words, the typing kept as a draft); a block during a reload; the check after a sleep; the copy
// for a start without internet and its clearing at sign-out; an older database without the table.
const { L, P1, ap, bl, start, txt, shown, sec, form, shut } = require("../blk"), { check } = L;
const NO = /admin tərəfindən qara siyahıya salınıb — bu nömrəyə qəbul yazmaq olmaz/;
const hide = (p, v) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); Object.defineProperty(document, "visibilityState", { value: h ? "hidden" : "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, v);
module.exports = async () => {
  const db = L.seed(); db.appts = [ap({ date: L.bakuToday(-5) })];
  let s = await start(L.AGENT, db, { rt: true });
  try {
    const p = s.page; await form(p); await p.fill("#f-line", "Aysel 050 111 22 33 sabah 21:00 İlkin"); await p.waitForTimeout(150); check(!(await shown(p, "#f-blk")), "free");
    const b = bl(); db.blocked_phones.push(b); s.ctl.rt("INSERT", "blocked_phones", b, null); await p.waitForTimeout(500);
    check(NO.test(await txt(p, "#f-blk")) && await shown(p, "#f-blk") && await p.inputValue("#f-name") === "Aysel", "blocked meanwhile: said in the open form");
    db.blocked_phones = []; s.ctl.rt("DELETE", "blocked_phones", null, { id: b.id }); await p.waitForTimeout(500); check(!(await shown(p, "#f-blk")), "taken off meanwhile");
    // the server knows, this phone does not
    db.blocked_phones = [bl()]; await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1500);
    check(db.appts.length === 1 && NO.test(await txt(p, "body")) && /Aysel/.test(await txt(p, ".draftbox")), "the server's refusal in the same words, the draft kept: " + [db.appts.length, await txt(p, "#main"), await txt(p, "#toast"), await txt(p, ".draftbox"), await txt(p, "#f-err"), await txt(p, "#f-blk"), await txt(p, "#sheet")].join(" # ").slice(150, 1200) + JSON.stringify(s.ctl.log.slice(-8)));
    await sec(p, "black"); check((await p.locator("#plist .blkrow").count()) === 1, "and the list is read again");
    // a block and an unblock during a reload whose (older) answer comes after them
    const old = JSON.parse(JSON.stringify(db.blocked_phones)), nb = bl({ phone: "070 888 77 66", name: "Yeni Blok" }); let go; const gate = new Promise((r) => (go = r)); let held = 0;
    await s.context.route("**/rest/v1/blocked_phones*", async (r) => { if (r.request().method() !== "GET" || held) return r.fallback(); held = 1; await gate; return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(old) }); });
    s.ctl.rt("UPDATE", "staff", {}, {}); for (let i = 0; i < 40 && !held; i++) await p.waitForTimeout(100); check(held, "a reload is on its way");
    db.blocked_phones = [nb]; s.ctl.rt("INSERT", "blocked_phones", nb, null); s.ctl.rt("DELETE", "blocked_phones", null, { id: old[0].id }); await p.waitForTimeout(300); go(); await p.waitForTimeout(900);
    const l = await txt(p, "#plist"); check(/Yeni Blok/.test(l) && !/Pis Pasiyent/.test(l), "the older answer does not win: " + l.slice(-200));
    // slept; the live line said nothing: the check on coming back
    db.blocked_phones.push(bl({ phone: "051 111 00 99", name: "Yuxuda" })); await p.evaluate(() => { const d = Date.now, o = 60000; window.__d = d; Date.now = () => d() + (window.__sh || 0); }); await hide(p, true); await p.evaluate(() => { window.__sh = 60000; }); await p.waitForTimeout(100); await hide(p, false); await p.waitForTimeout(1500);
    check(/Yuxuda/.test(await txt(p, "#plist")), "seen after a sleep");
    // the copy
    await hide(p, true); await p.waitForTimeout(400); await hide(p, false);
    check(/Yuxuda/.test(await p.evaluate(() => localStorage.getItem("ruqya.cache.v1") || "")), "in the copy");
    s.ctl.offline = true; await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await sec(p, "black"); check(/Yuxuda/.test(await txt(p, "#plist")), "shown without internet");
    s.ctl.offline = false; await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.waitForTimeout(300); await p.click('[data-act="logout"]'); await p.waitForTimeout(1000);
    check(!/Yuxuda/.test(await p.evaluate(() => JSON.stringify(localStorage) + document.body.innerText)), "nothing of it left after the sign-out");
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
  const d2 = L.seed(); d2.appts = [ap()]; delete d2.blocked_phones;
  s = await start(L.OWNER, d2);
  try {
    const p = s.page; await sec(p, "all"); check(!(await p.locator('[data-act="p-sec"][data-id="black"]').count()), "an older database: no section");
    await p.click('#plist [data-act="patient"]'); await p.waitForTimeout(500); check(!(await p.locator('#sheet [data-act="blk-open"]').count()), "no button"); await shut(p);
    await form(p); await p.fill("#f-line", "Aysel 050 111 22 34 sabah 21:00 İlkin"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900); check(d2.appts.length === 2, "bookings as before"); check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
