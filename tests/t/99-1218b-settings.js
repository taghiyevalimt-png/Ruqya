// 18.12 (round 5, settings / admin screens):
// 1) «Dil · Язык» without internet: the page was loaded again and a browser (iPhone home screen, computer) showed its
//    own «no connection» page instead of the app; now the language changes only when the server answers;
// 2) a new specialist with the name of one taken off the list: refused only after the round trip (it appeared and
//    vanished); now said at once, pointing to «Siyahıya qaytar»;
// 3) «Çıxış» and another account on the same phone: the previous account's patient search stayed typed in
//    «Pasiyentlər», and its «Geri al» bar stayed on the sign-in screen.
const L = require("../lib");
const fails = [], check = (c, m) => { if (!c) fails.push(m); };
module.exports = async () => {
  const db = L.seed(), past = new Date(Date.now() - 5 * 864e5).toISOString();
  db.readers.push({ id: "b0000000-0000-4000-8000-0000000000ff", name: "Köhnə Mütəxəssis", price: 0, share: 0, archived: true, created_at: past, color: null });
  const tm = L.bakuToday(1);
  db.appts.push({ id: L.uuid(), reader_id: L.R1, date: tm, time: "15:00", duration: 60, name: "Sabah Pasiyent", phone: "050 222 33 99", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: past, updated_at: past });
  const s = await L.open(L.OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    // 2) the name of a specialist taken off the list
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(300);
    s.ctl.log.length = 0;
    await p.click('[data-act="new-reader"]'); await p.fill("#r-name", "köhnə mütəxəssis "); await p.click('#sheet [data-act="save-reader"]'); await p.waitForTimeout(800);
    const e2 = await p.evaluate(() => { const e = document.getElementById("r-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/Siyahıya qaytar/.test(e2), "2) the name of an archived specialist: said at once with the way back: «" + e2 + "»");
    check(!s.ctl.log.some((l) => /readers/.test(l) && !/^GET|^HEAD/.test(l)), "2) nothing sent: " + s.ctl.log.filter((l) => /readers/.test(l)).join(" | "));
    await p.click('#sheet [data-act="close"]', { timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300);
    // 3) sign out, another account
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
    await p.fill("#q", "Test Pasiyent"); await p.waitForTimeout(400);
    await L.goDay(p, tm); await p.waitForTimeout(400);
    await p.click('#cal .ev:has-text("Sabah Pasiyent")'); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(900); await p.click('#sheet [data-act="cancel-appt"]').catch(() => {}); await p.waitForTimeout(400);
    const undoOn = await p.evaluate(() => { const u = document.getElementById("undo"); return !!(u && u.className === "on"); });
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.click('[data-act="logout"]'); await p.waitForTimeout(1200);
    const undo2 = await p.evaluate(() => { const u = document.getElementById("undo"); return !!(u && u.className === "on"); });
    check(undoOn && !undo2, "3) the «Geri al» bar is gone with the sign-out (it was on: " + undoOn + ")");
    s.ctl.uid = L.AGENT;
    await p.fill("#l-mail", "agent@x.az"); await p.fill("#l-pass", "x"); await p.click('[data-act="login"]'); await p.waitForTimeout(2500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    const q = await p.evaluate(() => { const e = document.getElementById("q"); return e ? e.value : null; });
    check(q === "" || q === null, "3) the next account does not get the previous one's patient search: «" + q + "»");
    // 1) the language without internet
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="view"]'); await p.waitForTimeout(300);
    await s.context.setOffline(true);
    let nav = 0; p.on("framenavigated", (f) => { if (f === p.mainFrame()) nav++; });
    await p.click('[data-act="lang"][data-id="ru"]'); await p.waitForTimeout(600);
    const st1 = await p.evaluate(() => ({ lang: localStorage.getItem("ruqya.lang"), app: !!document.querySelector("#tabs:not([hidden])"), txt: (document.getElementById("toast") || {}).textContent || "" }));
    check(nav === 0 && st1.app && st1.lang !== "ru", "1) offline: the app stays (no reload), the language is not switched: nav=" + nav + " lang=" + st1.lang);
    check(/internet lazımdır/.test(st1.txt), "1) offline: says that the internet is needed: " + st1.txt.slice(0, 300));
    await s.context.setOffline(false); await p.waitForTimeout(300);
    await Promise.all([p.waitForNavigation({ timeout: 10000 }), p.click('[data-act="lang"][data-id="ru"]')]);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    check(await p.evaluate(() => localStorage.getItem("ruqya.lang") === "ru" && /Настройки|Пациенты/.test(document.getElementById("tabs").innerText)), "1) online: switched to Russian");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } catch (e) { fails.push(String(e).split("\n")[0]); } finally { await s.close(); }
  L.check(!fails.length, fails.join("\n    "));
};
