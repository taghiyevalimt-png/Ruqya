// 22.12 («Qara siyahı»): a patient's number written with a tail — «050 111 22 33/44», «050 111 22 33 (2)» — was blocked by the last
// nine digits of the whole field (111223344), a number nobody has: the card says «qara siyahıda», an agent books 050 111 22 33 freely.
const B = require("../blk"), { L } = B, { check } = L;
module.exports = async () => {
  const bad = [];
  for (const ph of ["050 111 22 33/44", "050 111 22 33 (2)", "050 111 22 33, 055"]) {
    const db = L.seed(); db.appts = [B.ap({ phone: ph })];
    const s = await B.start(L.OWNER, db), p = s.page;
    try {
      await B.card(p, "Pis Pasiyent"); await p.click('#sheet [data-act="blk-open"]'); await p.waitForTimeout(500);
      await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(900);
      const k = db.blocked_phones.map((x) => x.k).join();
      if (k !== "501112233") bad.push("«" + ph + "» blocked as " + (k || "nothing"));
      if (!(await p.locator("#sheet .blkbox").count())) bad.push("«" + ph + "»: the card does not say it");
      if (await p.locator('#sheet [data-act="blk-open"]').count()) bad.push("«" + ph + "»: still offered to be blocked");
      check(!s.errors.length, s.errors.join(" | "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
