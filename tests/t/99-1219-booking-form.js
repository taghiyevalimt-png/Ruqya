// 19.12 (round 8, the booking form on a small phone): three bugs of the new-booking window —
// 1) «Ən yaxın boş vaxtlar» looked only between 09:00 and 21:30 even for a specialist whose «İş qrafiki» runs to 24:00:
//    his free evening (21:30–24:00) was never offered;
// 2) a draft whose length came from the «Bir sətirlə yaz» line («75 dəq», not in the list) came back as 1 h 30 min;
// 3) after a warning («Bu nömrəyə artıq qəbul var … bir də basın») «Yaz» lost the time it writes («· 14:00»), also
//    after the time was changed (owner 28.11: the time is seen at the moment of saving).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = []; const past = new Date(Date.now() - 5 * 864e5).toISOString(), d0 = "2026-12-19";
  const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: d0, duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: past, updated_at: past, name: "X", phone: "050 999 00 01" }, o));
  const all = {}; for (let k = 1; k <= 7; k++) all[k] = ["14:00", "24:00"];
  db.app_settings = [{ id: "work", value: { r: { [L.R1]: all } } }];
  mk({ time: "14:00", duration: 300, name: "Bir", phone: "050 999 00 02" }); mk({ time: "19:00", duration: 150, name: "Iki", phone: "050 999 00 03" });
  mk({ date: "2026-12-21", time: "12:00", reader_id: L.R2, name: "Gələcək", phone: "050 777 66 55" });
  const s = await L.open(L.OWNER, { db, clock: d0 + "T08:00:00Z", viewport: { width: 320, height: 568 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => localStorage.removeItem("ruqya.draft.v1"));
    // 1) free times inside the specialist's hours
    await p.click("#fab"); await p.locator("#f-reader").waitFor(); await p.waitForTimeout(300);
    await p.selectOption("#f-reader", L.R1); await p.selectOption("#f-dur", "90"); await p.click('[data-act="free-find"]'); await p.waitForTimeout(200);
    const chips = () => p.evaluate(() => [...document.querySelectorAll('#f-free [data-act="free-pick"]')].map((b) => b.dataset.d + " " + b.dataset.t));
    let c = await chips();
    check(c[0] === d0 + " 21:30", "1) Əli works to 24:00: his free 21:30 today is offered first: " + c.join(", "));
    check(c.every((x) => x.slice(11) >= "14:00" && x.slice(11) <= "22:30"), "1) all inside his hours (90 min to 24:00): " + c.join(", "));
    await p.selectOption("#f-reader", L.R2); await p.waitForTimeout(200); c = await chips();
    check(c.length && c.every((x) => x.slice(11) >= "09:00" && x.slice(11) <= "20:00"), "1) no schedule: 09:00–21:30 as before: " + c.join(", "));
    await p.click('[data-act="close"]'); await p.waitForTimeout(400);
    if (await p.locator('[data-act="draft-drop"]').count()) await p.click('[data-act="draft-drop"]');
    // 2) a draft keeps a length typed in the line
    await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.waitForTimeout(300);
    await p.fill("#f-line", "Aysel 050 111 22 33 sabah 14:00 75 dəq");
    check(await p.inputValue("#f-dur") === "75", "2) the line sets 75 min: " + await p.inputValue("#f-dur"));
    await p.click('[data-act="close"]'); await p.waitForTimeout(500);
    await p.click('[data-act="draft-open"]'); await p.locator("#f-dur").waitFor(); await p.waitForTimeout(300);
    check(await p.inputValue("#f-dur") === "75" && await p.inputValue("#f-name") === "Aysel", "2) the draft comes back with 75 min: " + await p.inputValue("#f-dur"));
    await p.click('[data-act="close"]'); await p.waitForTimeout(400);
    if (await p.locator('[data-act="draft-drop"]').count()) await p.click('[data-act="draft-drop"]');
    // 3) the save button keeps the time after a warning
    await p.click("#fab"); await p.locator("#f-reader").waitFor(); await p.waitForTimeout(300);
    await p.selectOption("#f-reader", L.R2); await p.fill("#f-name", "Gələcək"); await p.fill("#f-phone", "050 777 66 55");
    await p.fill("#f-date", "2026-12-20"); await p.fill("#f-time", "14:00"); await p.waitForTimeout(100);
    const btn = () => p.textContent('#sheet [data-act="save-appt"]');
    check(/14:00/.test(await btn()), "3) before: " + await btn());
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(300);
    check(/artıq qəbul var/.test(await p.textContent("#f-err")), "3) the duplicate-number warning: " + await p.textContent("#f-err"));
    check(/Yenə də/.test(await btn()) && /14:00/.test(await btn()), "3) armed button still shows the time: " + await btn());
    await p.fill("#f-time", "15:30"); await p.waitForTimeout(100);
    check(/15:30/.test(await btn()) && !/14:00/.test(await btn()), "3) and follows a changed time: " + await btn());
    await p.waitForTimeout(700); s.ctl.log.length = 0;
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
    const n = s.db.appts.filter((a) => a.name === "Gələcək" && a.date === "2026-12-20" && a.time === "15:30").length;
    check(n === 1 && s.ctl.log.filter((l) => /^POST.*appts/.test(l)).length === 1, "3) the second tap writes once: " + n + " " + s.ctl.log.filter((l) => !/^GET|^HEAD/.test(l)).join(" | "));
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
