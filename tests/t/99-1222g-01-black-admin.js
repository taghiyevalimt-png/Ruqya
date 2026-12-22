// 22.12 (owner): «Qara siyahı» — the admin: the patient's card (block with a reason, both numbers of the field, what is ahead,
// the red box, «Blokdan çıxar» with a second tap), the section with its search, a number added by hand, a number already in the
// list, a patient without a number, text of the staff shown as text (no HTML), Russian.
const { L, P1, P2, ap, bl, start, txt, shown, sec, card, shut } = require("../blk"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [ap(), ap({ time: "14:00", status: "hold", hold_until: new Date(Date.now() + 864e5).toISOString() }), ap({ date: L.bakuToday(-5) }),
    ap({ name: "İki Nömrə", phone: P2 + " / 070 333 44 55", time: "16:00" }), ap({ name: "Nömrəsiz Adam", phone: "yoxdur", time: "17:00" }), ap({ name: "<img src=x onerror=window.__x=1>", phone: "077 222 33 44", time: "18:00" })];
  let s = await start(L.OWNER, db);
  try {
    const p = s.page;
    await card(p, "Pis Pasiyent");
    check(!(await shown(p, "#sheet .blkbox")), "no box before");
    await p.click('#sheet [data-act="blk-open"]'); await p.locator("#bk-note").waitFor();
    check(!db.blocked_phones.length, "one tap blocks nothing");
    check(/qarşıda 2 qəbul/.test(await txt(p, "#sheet")), "what is ahead is said: " + await txt(p, "#sheet"));
    await p.fill("#bk-note", "<b>kobud</b> davranış"); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(700);
    check(db.blocked_phones.length === 1 && db.blocked_phones[0].k === "501112233" && db.blocked_phones[0].name === "Pis Pasiyent", JSON.stringify(db.blocked_phones));
    check(Object.keys(JSON.parse(JSON.stringify(db.blocked_phones[0]))).length === 7 && s.ctl.log.some((x) => /^POST .*blocked_phones/.test(x)), "written");
    let b = await txt(p, "#sheet .blkbox");
    check(/admin tərəfindən qara siyahıya salınıb/.test(b) && /Admin · /.test(b) && /<b>kobud<\/b> davranış/.test(b) && /Blokdan çıxar/.test(b), "the box: " + b);
    check(!(await shown(p, '#sheet [data-act="blk-open"]')), "no second «Qara siyahıya sal»");
    // two taps to take off; the first one survives a redraw
    await p.click('#sheet [data-act="blk-off"]'); await p.waitForTimeout(700); check(db.blocked_phones.length === 1 && /Bir də basın/.test(await txt(p, '#sheet [data-act="blk-off"]')), "one tap asks");
    await p.click('#sheet [data-act="blk-off"]'); await p.waitForTimeout(700); check(!db.blocked_phones.length && !(await shown(p, "#sheet .blkbox")), "taken off");
    await shut(p);
    // both numbers of the field
    await card(p, "İki Nömrə"); await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(300); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(800);
    check(db.blocked_phones.map((x) => x.k).sort().join() === "557654321,703334455", "both numbers: " + JSON.stringify(db.blocked_phones));
    check((await p.locator('#sheet [data-act="blk-off"]').count()) === 2, "each with its own button"); await shut(p);
    await card(p, "Nömrəsiz Adam"); check(!(await shown(p, '#sheet [data-act="blk-open"]')) && /ən azı 7 rəqəm/.test(await txt(p, "#sheet")), "no number: said why"); await shut(p);
    await card(p, "onerror"); await p.click('#sheet [data-act="blk-open"]'); await p.fill("#bk-note", "<img src=x onerror=window.__x=2>"); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(600); await shut(p);
    // the section
    await sec(p, "black");
    check((await p.locator("#plist .blkrow").count()) === 3 && / 3$/.test(await txt(p, '[data-act="p-sec"][data-id="black"]')), "three rows and the number on the chip");
    check(/«Qara siyahı» nədir/.test(await txt(p, "#plist")) && await p.evaluate(() => !window.__x && !document.querySelector("#plist img")), "explained; names are text");
    await p.fill("#q", "070 333"); await p.waitForTimeout(500); check((await p.locator("#plist .blkrow").count()) === 1, "search by number");
    await p.fill("#q", "iki"); await p.waitForTimeout(500); check((await p.locator("#plist .blkrow").count()) === 2, "search by name");
    await p.fill("#q", ""); await p.waitForTimeout(400);
    await p.click('#plist [data-act="blk-open"]'); await p.locator("#bk-phone").waitFor(); await p.waitForTimeout(400);
    await p.fill("#bk-phone", "123"); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(200); check(/ən azı 7 rəqəm/.test(await txt(p, "#bk-err")), "too short");
    await p.fill("#bk-phone", "+994 55 765-43-21"); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(200); check(/artıq qara siyahıdadır/.test(await txt(p, "#bk-err")) && db.blocked_phones.length === 3, "already there, in any form");
    await p.fill("#bk-phone", "+994 51 999 88 77"); await p.fill("#bk-name", "Əl İlə"); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(700);
    check(db.blocked_phones.some((x) => x.k === "519998877" && x.name === "Əl İlə") && /Əl İlə/.test(await txt(p, "#plist")), "added by hand");
    // the same number written a second ago by another admin (not seen here yet): 23505 → said, reloaded, one row
    db.blocked_phones.push(bl({ phone: "0607770011", name: "Başqa Admin" }));
    await p.click('#plist [data-act="blk-open"]'); await p.locator("#bk-phone").waitFor(); await p.fill("#bk-phone", "060 777 00 11"); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(2200);
    check(/artıq qara siyahıdadır/.test(await p.evaluate(() => document.body.innerText)) && /Başqa Admin/.test(await txt(p, "#plist")) && db.blocked_phones.filter((x) => x.k === "607770011").length === 1, "23505 is said plainly");
    // a refused write: the row leaves the screen, the reason waits in the window
    await card(p, "Pis Pasiyent"); await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(300); await p.fill("#bk-note", "səbəbim"); s.ctl.failWrite = { status: 500, body: { code: "XX000", message: "x" } };
    await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(1500); check(!(await shown(p, "#sheet .blkbox")) && !db.blocked_phones.some((x) => x.k === "501112233"), "taken back");
    await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(300); check(await p.inputValue("#bk-note") === "səbəbim", "the reason is kept"); await shut(p);
    await sec(p, "black"); const n0 = db.blocked_phones.length, off = p.locator('#plist .blkrow:has-text("Əl İlə") [data-act="blk-off"]');
    await off.click(); await p.waitForTimeout(700); check(db.blocked_phones.length === n0, "a second tap in the list too"); await off.click(); await p.waitForTimeout(700);
    check(db.blocked_phones.length === n0 - 1 && !/Əl İlə/.test(await txt(p, "#plist")), "taken off in the list");
    // the sign before the name: the patients' list, the day's list, its blocks
    await sec(p, "all"); check(/⛔ İki Nömrə/.test(await txt(p, "#plist")) && !/⛔ Pis/.test(await txt(p, "#plist")), "the patients' list");
    await L.goDay(p, L.bakuToday(3)); await p.waitForTimeout(500); check(/⛔ İki/.test(await txt(p, "#cal")), "the block");
    await p.click('#top [data-act="view"][data-id="list"]'); await p.waitForTimeout(500); check(/⛔ İki Nömrə/.test(await txt(p, "#main")), "the day's list");
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
  const d2 = L.seed(); d2.appts = [ap()]; d2.blocked_phones = [bl({ note: "qeyd" })];
  s = await start(L.OWNER, d2, { lang: "ru" });
  try {
    const p = s.page; await card(p, "Pis Pasiyent"); const b = await txt(p, "#sheet .blkbox");
    check(/Пациент в чёрном списке — его внёс админ\./.test(b) && /Причина: qeyd/.test(b) && /Разблокировать/.test(b), "ru box: " + b); await shut(p);
    await sec(p, "black"); const t = await txt(p, "#main"); check(/Чёрный список/.test(t) && /Заблокировал\(а\): Admin/.test(t) && !/siyah/i.test(t), "ru section: " + t);
    d2.blocked_phones = []; await p.evaluate(() => 0); check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
