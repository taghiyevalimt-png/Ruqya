// 31.12: an admin has a window of the admins open; another admin takes the role away. «Yadda saxla» in it did nothing, without a word, and
// the journal (names and numbers of every patient) stayed on the screen. Now the window is closed and it says why; a window anybody may
// have stays, and an admin's own windows are left alone while he is one.
const { open, check, AGENT, SPEC, R1, seed } = require("../lib");
module.exports = async () => {
  const db = seed(), me = db.staff.find((x) => x.id === AGENT); me.role = "admin"; db.app_settings = [];
  db.audit_log = [{ id: 7, at: new Date().toISOString(), uid: AGENT, tbl: "appts", op: "DELETE", row_id: "x", old: { name: "Silinmiş Pasiyent", phone: "050 999 88 77", reader_id: R1 }, new: null }];
  const s = await open(AGENT, { db, rt: true });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const role = async (r) => { const o = { ...me }; me.role = r; s.ctl.rt("UPDATE", "staff", me, o); await p.waitForTimeout(1600); };
    const shown = () => p.evaluate(() => { const e = document.querySelector("#sheet"); return e && !document.querySelector("#overlay").hidden ? e.textContent : ""; });
    for (const [sec, sel] of [["staff", '[data-act="audit"]'], ["spec", '[data-act="work"][data-id="' + R1 + '"]'], ["staff", '[data-act="edit-staff"][data-id="' + SPEC + '"]'], ["breaks", '[data-act="brkgr"]']]) {
      if (me.role !== "admin") await role("admin");
      await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="' + sec + '"]'); await p.click("#main " + sel); await p.waitForTimeout(700);
      const t0 = await shown(); check(t0.length > 20, "open: " + sel); if (/audit/.test(sel)) check(/050 999 88 77/.test(t0), "the journal shows the patient");
      const o = { ...me }; s.ctl.rt("UPDATE", "staff", me, o); await p.waitForTimeout(1600); check((await shown()).length > 20, "still an admin: the window stays: " + sel);
      await role("agent"); check(await shown() === "", "no admin any more: closed: " + sel + " " + (await shown()).slice(0, 60));
      check(/Admin rolunuz götürülüb/.test(await p.evaluate(() => document.body.innerText)), "and it says why: " + sel);
    }
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="acc"]'); await p.click('#main [data-act="me"]'); await p.waitForTimeout(400);
    const o = { ...me }; s.ctl.rt("UPDATE", "staff", me, o); await p.waitForTimeout(1600); check(/Profil/.test(await shown()), "«Profil» is not a window of the admins");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
