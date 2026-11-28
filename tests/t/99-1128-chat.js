// Owner 28.11: «Mesajlar» — a seventh button: the users talk to each other like in Telegram. Every user sees all the
// others at once; an empty talk says «Siz bu istifadəçi ilə hələ söhbətə başlamamısınız» until the first message;
// unread messages — a red circle with their number on the button.
const { open, check, OWNER, AGENT, SPEC, seed } = require("../lib");
module.exports = async () => {
  const db = seed();
  const s = await open(OWNER, { db });
  let p;
  try {
    p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    check(await p.locator('#tabs [data-tab="msg"] .tbadge').isHidden(), "no unread: no red circle");
    await p.click('#tabs [data-tab="msg"]'); await p.locator(".clist").waitFor();
    const users = await p.$$eval(".crow .cname", (xs) => xs.map((x) => x.textContent));
    check(users.length === 2 && users.includes("Nurlana") && users.includes("Əli") && !users.includes("Admin"), "all the other users at once (not oneself): " + users);
    check(/Satış agenti/.test(await p.textContent(".clist")) && /Mütəxəssis/.test(await p.textContent(".clist")), "with their roles while nothing is written");
    // search
    await p.fill("#cq", "nur"); await p.waitForTimeout(300);
    check(await p.locator(".crow").count() === 1, "search by name");
    await p.fill("#cq", ""); await p.waitForTimeout(300);
    await p.click('.crow:has-text("Nurlana")'); await p.locator("#chat-in").waitFor();
    check(/Siz bu istifadəçi ilə hələ söhbətə başlamamısınız/.test(await p.textContent("#msgs")), "an empty talk says so");
    check(!(await p.locator("#tabs").isVisible()), "the bottom bar steps aside in a talk");
    check(/Nurlana/.test(await p.textContent("#top")) && /Satış agenti/.test(await p.textContent("#top")), "the head: name and role");
    await p.fill("#chat-in", "  Salam, sabah 10:00 boşdur?\nZəng edin  "); await p.click('[data-act="chat-send"]'); await p.waitForTimeout(500);
    const m = s.db.chat_messages[0];
    check(s.db.chat_messages.length === 1 && m.sender === OWNER && m.recipient === AGENT && m.body === "Salam, sabah 10:00 boşdur?\nZəng edin", "sent as me to her, trimmed, lines kept: " + JSON.stringify(m));
    check(!/hələ söhbətə başlamamısınız/.test(await p.textContent("#msgs")), "after the first message the note is gone");
    check(await p.locator("#msgs .bub.me").count() === 1 && /Zəng edin/.test(await p.textContent("#msgs .bub.me")) && await p.locator("#msgs .bub.me .tk").count() === 1, "my bubble on the right with one tick");
    check(await p.inputValue("#chat-in") === "", "the box is empty again");
    // a failed send: marked, a tap sends again
    s.ctl.failChat = "net"; await p.fill("#chat-in", "İkinci"); await p.click('[data-act="chat-send"]'); await p.waitForTimeout(500);
    check(await p.locator("#msgs .bub.fail").count() === 1 && s.db.chat_messages.length === 1, "no internet: the bubble says it was not sent");
    await p.click("#msgs .bub.fail"); await p.waitForTimeout(500);
    check(await p.locator("#msgs .bub.fail").count() === 0 && s.db.chat_messages.length === 2, "a tap sends it again");
    // the phone's «back» leaves the talk
    await p.goBack(); await p.waitForTimeout(400);
    check(await p.locator(".clist").count() === 1 && await p.locator("#tabs").isVisible(), "«back»: the list again, with the bottom bar");
    check(/Siz:/.test(await p.textContent('.crow:has-text("Nurlana")')) && /İkinci/.test(await p.textContent('.crow:has-text("Nurlana")')), "the list shows the last message: «Siz: İkinci»");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // the other side: a red circle with 2, the list says 2, opening reads them
  const s2 = await open(AGENT, { db: s.db });
  try {
    p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const b = p.locator('#tabs [data-tab="msg"] .tbadge');
    check(await b.isVisible() && (await b.textContent()) === "2", "the red circle with 2 on the Mesajlar button: " + await b.textContent());
    await p.click('#tabs [data-tab="msg"]'); await p.locator(".clist").waitFor();
    check((await p.textContent('.crow:has-text("Admin") .cun')) === "2" && (await p.$eval(".crow .cname", (e) => e.textContent)) === "Admin", "the talk with unread messages on top, with 2");
    await p.click('.crow:has-text("Admin")'); await p.locator("#chat-in").waitFor(); await p.waitForTimeout(600);
    check(s2.db.chat_messages.every((x) => x.read_at), "opening the talk marks them read on the server");
    check(await p.locator("#msgs .bub.them").count() === 2 && await p.locator("#msgs .dsep").count() === 1, "two bubbles on the left under «Bugün»");
    await p.fill("#chat-in", "Bəli, boşdur"); await p.click('[data-act="chat-send"]'); await p.waitForTimeout(500);
    await p.click('[data-act="chat-back"]'); await p.waitForTimeout(300);
    check(await b.isHidden(), "all read: the circle is gone");
    check(!s2.errors.length, "no page errors: " + s2.errors.join(" | "));
  } finally { await s2.close(); }
  // the first side sees the read mark and the answer; another user sees none of it
  const s3 = await open(OWNER, { db: s.db });
  try {
    p = s3.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="msg"]'); await p.click('.crow:has-text("Nurlana")'); await p.locator("#chat-in").waitFor(); await p.waitForTimeout(400);
    check(await p.locator("#msgs .bub.me .rd").count() === 2, "my two messages show two ticks (read)");
    check(/Bəli, boşdur/.test(await p.textContent("#msgs .bub.them")), "her answer is there");
  } finally { await s3.close(); }
  const s4 = await open(SPEC, { db: s.db, lang: "ru" });
  try {
    p = s4.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="msg"]'); await p.locator(".clist").waitFor();
    check(!/Salam|Bəli/.test(await p.textContent(".clist")), "another user does not see their talk");
    await p.click('.crow:has-text("Admin")'); await p.locator("#chat-in").waitFor();
    check(/Вы ещё не начали разговор с этим пользователем/.test(await p.textContent("#msgs")), "Russian: «Вы ещё не начали разговор с этим пользователем»");
    check(!s4.errors.length, "no page errors (ru): " + s4.errors.join(" | "));
  } finally { await s4.close(); }
};
