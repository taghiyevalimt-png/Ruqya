// 29.11 (owner: «ищи ошибки … в том числе которые могут возникнуть в будущем»): every return to the app read all
// messages of 400 days and all registrations of 75 days again — later that is tens of thousands of rows each time.
// Now: messages of the last 120 days at the start, then only what was written or read since; a talk's older messages
// when it is opened; registrations: only new rows plus a row count (a deletion elsewhere reads the period again).
const { open, check, OWNER, AGENT, seed } = require("../lib");
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
const hide = (p, on) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, on);
module.exports = async () => {
  const db = seed();
  db.chat_messages = [
    { id: "c0000000-0000-4000-8000-000000000001", sender: AGENT, recipient: OWNER, body: "Köhnə mesaj (150 gün)", created_at: ago(150), read_at: ago(149) },
    { id: "c0000000-0000-4000-8000-000000000002", sender: OWNER, recipient: AGENT, body: "Yeni sual", created_at: ago(5), read_at: null }];
  db.registrations = [{ id: "d0000000-0000-4000-8000-000000000001", phone: "050 111 22 33", created_by: AGENT, created_at: ago(2) },
    { id: "d0000000-0000-4000-8000-000000000002", phone: "055 111 22 34", created_by: AGENT, created_at: ago(1) }];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    const first = s.ctl.log.filter((x) => /chat_messages/.test(x));
    check(first.length >= 1 && first.every((x) => /created_at=gte\./.test(x) && !/or=/.test(x)), "the start reads the recent messages: " + first.join(" | "));
    const since = decodeURIComponent(first[0]).match(/created_at=gte\.([^&]+)/)[1];
    check(Math.abs(Date.parse(since) - (Date.now() - 120 * 864e5)) < 3 * 864e5, "…of 120 days (not 400): " + since);
    await p.click('#tabs [data-tab="msg"]'); await p.locator(".clist").waitFor();
    await p.click('.crow:has-text("Nurlana")'); await p.locator("#chat-in").waitFor(); await p.waitForTimeout(800);
    const txt = await p.textContent("#msgs");
    check(/Köhnə mesaj/.test(txt) && /Yeni sual/.test(txt), "opening the talk brings its older messages too: " + txt.slice(0, 120));
    const old = s.ctl.log.filter((x) => /chat_messages/.test(x) && /created_at=lt\./.test(x));
    check(old.length === 1 && /or=/.test(decodeURIComponent(old[0])), "…for this talk only, once: " + old.join(" | "));
    await p.click('[data-act="chat-back"]'); await p.waitForTimeout(300);
    // meanwhile on the server: a new message for me, my question was read, a registration added and one deleted
    db.chat_messages.push({ id: "c0000000-0000-4000-8000-000000000003", sender: AGENT, recipient: OWNER, body: "Bəli, boşdur", created_at: new Date().toISOString(), read_at: null });
    db.chat_messages[1].read_at = new Date().toISOString();
    db.registrations.push({ id: "d0000000-0000-4000-8000-000000000003", phone: "070 111 22 35", created_by: AGENT, created_at: new Date().toISOString() });
    s.ctl.log.length = 0;
    await hide(p, true); await p.waitForTimeout(21000); await hide(p, false); await p.waitForTimeout(2500);
    const back = s.ctl.log.filter((x) => /chat_messages/.test(x) && /^GET/.test(x));
    check(back.length >= 1 && back.every((x) => /or=/.test(decodeURIComponent(x)) && !/created_at=gte\./.test(x)), "back in the app: only what is new or newly read: " + back.join(" | "));
    check(await p.textContent('#tabs [data-tab="msg"] .tbadge') === "1", "the new message counts as unread");
    check(/Bəli, boşdur/.test(await p.textContent('.crow:has-text("Nurlana")')), "and shows in the list");
    await p.click('.crow:has-text("Nurlana")'); await p.waitForTimeout(500);
    check(await p.locator("#msgs .bub.me .rd").count() === 1, "my question shows as read (two ticks)");
    await p.click('[data-act="chat-back"]'); await p.waitForTimeout(300);
    const rg = s.ctl.log.filter((x) => /registrations/.test(x) && /^GET/.test(x));
    check(rg.some((x) => /created_at=gte\./.test(x) && /order=created_at\.asc/.test(x)), "registrations: only the new rows: " + rg.join(" | "));
    await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(400);
    check(/070 111 22 35/.test(await p.textContent("#main")), "the new registration is there");
    // a registration deleted on another phone (the realtime line was down): the count differs → the period again
    db.registrations = db.registrations.filter((x) => x.phone !== "050 111 22 33");
    s.ctl.log.length = 0;
    await hide(p, true); await p.waitForTimeout(21000); await hide(p, false); await p.waitForTimeout(2500);
    check(!/050 111 22 33/.test(await p.textContent("#main")) && /070 111 22 35/.test(await p.textContent("#main")), "a deletion elsewhere is noticed by the count: " + (await p.textContent("#main")).slice(0, 160));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
