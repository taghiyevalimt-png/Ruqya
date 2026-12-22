// 22.12: a red message in the booking form (a blocked number, «Seçmək vacibdir…») squeezed the «Rezerv» row and its hint jumped out
// of the window on the right (it stands under the box as without a message).
const { L, bl, start, form } = require("../blk"), { check } = L;
module.exports = async () => {
  for (const [w, h] of [[390, 844], [320, 600]]) {
    const db = L.seed(); db.blocked_phones = [bl({})];
    const s = await start(L.AGENT, db, { lang: "ru", viewport: { width: w, height: h } });
    try {
      const p = s.page, at = () => p.evaluate(() => { const r = document.querySelector("#sheet .holdhelp").getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; });
      await form(p); const a = await at(); await p.fill("#f-phone", "0501112233"); await p.waitForTimeout(300); const b = await at();
      check(a.join() === b.join() && b[1] <= w, w + " px: the hint stays in its place: " + a + " → " + b);
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
