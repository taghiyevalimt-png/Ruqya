// 29.12 «Qara siyahı» → «Nömrə əlavə et»: a number copied from WhatsApp (with invisible direction marks and a long dash) was refused
// as wrong; a number with a digit missing was taken («Pasiyent qara siyahıya salındı»): the patient was not blocked, but
// strangers whose numbers begin so were. And a patient written with «000 00 00» could be blocked: ⛔ stood at everybody written so.
const { L, P1, ap, start, sec, txt } = require("../blk"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.blocked_phones = [];
  db.appts = [ap({}), ap({ name: "Nömrəsi Yox", phone: "000 00 00", time: "14:00" }), ap({ name: "Başqa Adam", phone: "0000000", time: "16:00" })];
  const s = await start(L.OWNER, db);
  try {
    const p = s.page, add = async (v) => { await p.click('#plist [data-act="blk-open"]'); await p.locator("#bk-phone").waitFor(); await p.waitForTimeout(400); await p.fill("#bk-phone", v); await p.click('#sheet [data-act="save-blk"]'); await p.waitForTimeout(700); };
    await sec(p, "black");
    await add("\u202a+994 51 234\u201156\u201178\u202c");
    check(db.blocked_phones.length === 1 && /512345678$/.test(db.blocked_phones[0].phone.replace(/\D/g, "")) && !/[^\d\s+()-]/.test(db.blocked_phones[0].phone), "copied from WhatsApp: blocked: " + JSON.stringify(db.blocked_phones.map((x) => x.phone)) + " " + await txt(p, "#bk-err"));
    if (await p.locator("#bk-phone").count()) { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400); }
    const n = db.blocked_phones.length; await add("050 234 56 7");
    check(db.blocked_phones.length === n && /əsl nömrəyə oxşamır/.test(await txt(p, "#bk-err") || ""), "a digit missing: said, not blocked: " + JSON.stringify(db.blocked_phones.map((x) => x.phone)));
    check(!db.blocked_phones.some((x) => "0502345679".includes(x.phone.replace(/\D/g, "").slice(-9))), "a stranger's number is free");
    if (await p.locator("#bk-phone").count()) { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400); }
    await sec(p, "all"); await p.click('#plist [data-act="patient"]:has-text("Nömrəsi Yox")'); await p.locator("#sheet h2").waitFor(); await p.waitForTimeout(400);
    check(await p.locator('#sheet [data-act="blk-open"]').count() === 0 && /Qara siyahıya salmaq olmur/.test(await txt(p, "#sheet")), "«000 00 00» is no number to block");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    await p.click('#plist [data-act="patient"]:has-text("Pis Pasiyent")'); await p.locator('#sheet [data-act="blk-open"]').waitFor();
    check(true, "a patient with a real number can be blocked");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
