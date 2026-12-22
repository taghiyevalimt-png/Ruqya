// 22.12: «Qara siyahı», the independent check: with the keyboard open the red line is above it (the one-line entry and the number);
// a double tap on «Qara siyahıya sal» opens nothing else; words in the number field do not spoil the block (the table takes 40
// letters; a digit in brackets is not the number); the explanation of «Rezerv» is inside the window; Gecə: contrast 4.5.
const { L, P1, ap, bl, start, shown, card, form, shut } = require("../blk"), { check } = L;
const above = (p, q) => p.evaluate((x) => { const e = document.querySelector(x); if (!e || !e.offsetParent) return false; const r = e.getBoundingClientRect(), s = document.getElementById("sheet").getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= s.top; }, q);
module.exports = async () => {
  const d1 = L.seed(); d1.appts = []; d1.blocked_phones = [bl()];
  for (const lang of ["az", "ru"]) {
    const s = await start(L.AGENT, d1, { lang, viewport: { width: 320, height: 640 } });
    try {
      const p = s.page; await form(p);
      const h = await p.evaluate(() => { const r = document.querySelector("#sheet .holdhelp").getBoundingClientRect(); return [r.left, r.right, innerWidth]; }); check(h[0] >= 0 && h[1] <= h[2], lang + ": the explanation of the reserve is on the screen: " + h);
      await p.click("#f-line"); await p.setViewportSize({ width: 320, height: 333 }); await p.waitForTimeout(400);
      check(!(await shown(p, "#f-lblk")), "nothing yet"); await p.fill("#f-line", "Aysel 050 111 22 33 sabah 21:00 İlkin"); await p.waitForTimeout(200);
      check(await above(p, "#f-lblk") && await above(p, "#f-line"), lang + ": said beside the line, above the keyboard");
      await p.fill("#f-line", "Aysel 050 111 22 34 sabah 21:00 İlkin"); await p.waitForTimeout(150); check(!(await shown(p, "#f-lblk")), "a free number: gone");
      await p.focus("#f-phone"); await p.waitForTimeout(400); await p.fill("#f-phone", P1); await p.waitForTimeout(400);
      check(await above(p, "#f-blk") && await above(p, "#f-phone"), lang + ": under the number, above the keyboard"); check(!s.errors.length, s.errors.join());
    } finally { await s.close(); }
  }
  const db = L.seed(); db.appts = [ap(), ap({ time: "15:00" }), ap({ time: "18:00" }), ap({ name: "Uzun", phone: "055 765 43 21 (həyat yoldaşı Əli, axşam zəng edin)", time: "20:00" }), ap({ name: "Mötərizə", phone: "077 222 33 44 (yoldaşı 2)", time: "21:30" })];
  const s = await start(L.OWNER, db, { init: [() => localStorage.setItem("ruqya.look3", "night")] });
  try {
    const p = s.page; await card(p, "Pis Pasiyent"); await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(500);
    const c = await p.evaluate(() => getComputedStyle(document.querySelector('#sheet [data-act="save-blk"]')).color); check(c === "rgb(255, 176, 165)", "readable in Gecə: " + c);
    check(await p.evaluate(() => getComputedStyle(document.querySelector("#sheet .warnbox p")).color === getComputedStyle(document.querySelector("#sheet")).color), "«what is ahead» in the ink of the window");
    const b = await p.locator('#sheet [data-act="save-blk"]').boundingBox(); await p.mouse.dblclick(b.x + 40, b.y + 20); await p.waitForTimeout(900);
    check(db.blocked_phones.length === 1 && await shown(p, "#sheet .blkbox") && !(await shown(p, "#f-name")), "a double tap: blocked once, the card stays"); await shut(p);
    for (const [n, k] of [["Uzun", "557654321"], ["Mötərizə", "772223344"]]) { await card(p, n); await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(300); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(800);
      const x = db.blocked_phones.find((y) => y.k === k); check(x && x.phone.length <= 40, n + ": " + JSON.stringify(db.blocked_phones.map((y) => [y.phone, y.k]))); check(await shown(p, "#sheet .blkbox") && !(await shown(p, '#sheet [data-act="blk-open"]')), n + ": the box"); await shut(p); }
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
