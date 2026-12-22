// 22.12 (owner): «Если пациент забанен, агенты уже не смогут записать по этому номеру» — a sales agent: the red line as soon as
// the number is typed (any form, also in the one-line entry), no request sent, nothing typed lost; the same for a reserve, «Yaz»,
// «Geri qaytar», «Qəbula çevir», «Rezervi uzat», «Geri al»; an existing booking keeps its other changes; an admin writes with a
// second tap; the list is read-only; a specialist sees only the box.
const { L, P1, ap, bl, start, txt, shown, sec, card, form, shut, writes } = require("../blk"), { check } = L;
const NO = /admin tərəfindən qara siyahıya salınıb — bu nömrəyə qəbul yazmaq olmaz/;
module.exports = async () => {
  const db = L.seed(), hu = () => new Date(Date.now() + 864e5).toISOString();
  const A = ap(), G = ap({ time: "14:00", status: "cancel" }), H = ap({ time: "16:00", status: "hold", hold_until: hu(), date: L.bakuToday(9) }), O = ap({ name: "Yaxşı", phone: "070 000 11 22", time: "18:00" });
  db.appts = [A, G, H, O]; db.blocked_phones = [bl({ note: "gəlmir" })];
  let s = await start(L.AGENT, db);
  try {
    const p = s.page, w0 = () => writes(s, "appts");
    await form(p);
    for (const n of ["+994 50 111 22 33", "0501112233", "00994501112233", "50 111-22-33", "055 765 43 21 / 050 111 22 33"]) {
      await p.fill("#f-phone", "050 111 22 3"); await p.waitForTimeout(60); check(!(await shown(p, "#f-blk")), "nothing for a piece of it");
      await p.fill("#f-phone", n); await p.waitForTimeout(60); check(NO.test(await txt(p, "#f-blk")) && await shown(p, "#f-blk"), "said for " + n);
    }
    await p.fill("#f-phone", ""); await p.fill("#f-line", "Aysel 050 111 22 33 sabah 21:00 İlkin"); await p.waitForTimeout(150);
    check(await shown(p, "#f-blk"), "the one-line entry"); const n0 = w0();
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500);
    check(NO.test(await txt(p, "#f-err")) && w0() === n0 && db.appts.length === 4, "refused before any request");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800); check(w0() === n0 && await shown(p, "#f-err"), "a second tap does not pass");
    check(await p.inputValue("#f-name") === "Aysel" && await p.inputValue("#f-time") === "21:00", "the typing stays");
    await p.check("#f-hold"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(300); check(w0() === n0, "no reserve either");
    await shut(p); check(/Aysel/.test(await txt(p, ".draftbox")), "kept as a draft");
    await p.click('.draftbox [data-act="draft-open"]'); await p.waitForTimeout(700); check(await shown(p, "#f-blk"), "said again in the reopened draft");
    await p.fill("#f-phone", "070 555 66 77"); await p.waitForTimeout(80); check(!(await shown(p, "#f-blk")) && !(await shown(p, "#f-err")), "another number: the lines go");
    await p.uncheck("#f-hold"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900); check(db.appts.length === 5 && w0() === n0 + 1, "and is saved");
    // «Yaz» in the patients' list
    await card(p, "Pis Pasiyent"); check(await shown(p, "#sheet .blkbox") && /Səbəb: gəlmir/.test(await txt(p, "#sheet .blkbox")) && !(await p.locator('#sheet [data-act^="blk-"]').count()), "the box, no buttons");
    await p.click('#sheet [data-act="repeat"]'); await p.waitForTimeout(700); check(await shown(p, "#f-blk"), "«Yeni qəbul yaz» says it at once"); await shut(p);
    // «Geri qaytar», «Qəbula çevir», «Rezervi uzat»
    const n1 = w0(); await sec(p, "cancel"); await p.waitForTimeout(500); await p.click('#plist [data-act="status"]'); await p.waitForTimeout(400);
    check(w0() === n1 && G.status === "cancel" && NO.test(await txt(p, "body")), "«Geri qaytar» refused");
    await sec(p, "hold"); await p.click('#plist [data-act="hold-ok"]'); await p.waitForTimeout(400); check(w0() === n1 && H.status === "hold", "«Qəbula çevir» refused");
    await p.click('#plist [data-act="view-appt"]'); await p.waitForTimeout(500); check(await shown(p, "#sheet .blkbox"), "the box on the booking's card");
    await p.click('#sheet [data-act="hold-more"]'); await p.waitForTimeout(400); check(w0() === n1, "«Rezervi uzat» refused"); await shut(p);
    // an existing booking: the note and the time — yes; the number of another booking changed to the blocked one — no
    const open = async (n, d) => { await L.goDay(p, d); await p.waitForTimeout(300); await p.click('#cal .ev:has-text("' + n + '")'); await p.waitForTimeout(500); await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(700); };
    await open("Pis", A.date); check(!(await shown(p, "#f-blk")), "his own old number: no refusal"); await p.fill("#f-time", "11:00"); await p.fill("#f-note", "vaxt dəyişdi");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900); const a = db.appts.find((x) => x.id === A.id); check(a.time === "11:00" && a.note === "vaxt dəyişdi", "time and note saved");
    await open("Yaxşı", O.date); await p.fill("#f-phone", P1); await p.waitForTimeout(80); check(await shown(p, "#f-blk"), "changed to the blocked number"); const n2 = w0();
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400); check(w0() === n2, "refused"); await p.fill("#f-phone", O.phone); await shut(p);
    // cancelling is allowed, its «Geri al» is a bringing back
    await p.click('#cal .ev:has-text("Pis")'); await p.waitForTimeout(500); const c = p.locator('#sheet [data-act="cancel-appt"]'); await c.click(); await p.waitForTimeout(700); await c.click(); await p.waitForTimeout(600);
    check(db.appts.find((x) => x.id === A.id).status === "cancel", "cancelled"); const n3 = w0(); await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500);
    check(w0() === n3 && NO.test(await txt(p, "body")), "«Geri al» refused plainly");
    await sec(p, "black"); check((await p.locator("#plist .blkrow").count()) === 1 && !(await p.locator('#plist [data-act="blk-off"],#plist [data-act="blk-open"]').count()), "the list is read-only");
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
  // an admin: warned, a second tap goes on
  const d2 = L.seed(), G2 = ap({ status: "cancel", time: "14:00" }); d2.appts = [G2]; d2.blocked_phones = [bl()];
  s = await start(L.OWNER, d2);
  try {
    const p = s.page; await form(p); await p.fill("#f-line", "Aysel 050 111 22 33 sabah 21:00 İlkin"); await p.waitForTimeout(150); check(/Siz admin kimi yaza bilərsiniz/.test(await txt(p, "#f-blk")), "warned");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700); check(d2.appts.length === 1 && /bir də basın/.test(await txt(p, "#f-err")), "asked once more");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900); check(d2.appts.length === 2, "saved by the second tap");
    d2.appts = d2.appts.filter((x) => x.name !== "Aysel"); await p.reload(); await p.waitForTimeout(2000);
    await sec(p, "cancel"); await p.waitForTimeout(400); await p.click('#plist [data-act="status"]'); await p.waitForTimeout(700); check(G2.status === "cancel", "bringing back asks too");
    await p.click('#plist [data-act="status"]'); await p.waitForTimeout(700); check(d2.appts[0].status === "wait", "and goes on"); check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
  const d3 = L.seed(); d3.appts = [ap({ reader_id: L.R1 })]; d3.blocked_phones = [bl(), bl({ phone: "077 123 45 67", name: "Başqasının" })];
  s = await start(L.SPEC, d3);
  try {
    const p = s.page; await card(p, "Pis Pasiyent"); check(await shown(p, "#sheet .blkbox") && !(await p.locator('#sheet [data-act^="blk-"]').count()), "a specialist: the box only"); await shut(p);
    check(!(await p.locator('[data-act="p-sec"][data-id="black"]').count()), "no section for him");
    await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await p.waitForTimeout(300);
    const c = await p.evaluate(() => localStorage.getItem("ruqya.cache.v1") || ""); check(!c || (/501112233/.test(c) && !/Başqasının/.test(c)), "his phone keeps only his own patients of the list");
  } finally { await s.close(); }
};
