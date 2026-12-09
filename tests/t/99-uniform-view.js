// Owner 18.11 (second list of notes):
//  - default for everybody: height «Kiçik», width «Standart» (not «Bütün gün»), also on phones that had «Bütün gün»
//    before; (08.12, owner, queue 21: «the block size by itself» — there is no choice in Ayarlar any more, every phone
//    draws Kiçik + Standart whatever it had chosen; «Blokların eni / hündürlüyü» are gone from Görünüş);
//  - the specialists' names at the bottom in every mode, not only «Bütün gün»;
//  - in every mode a block shows the ✅ marks and the patient's name, the phone (a second line if needed) and only the
//    agent's name — no time, no «Yazdı:»; in «Bütün gün» only the name and the ✅ (owner 24.11, 99-1124-fit-names.js).
const { open, check, OWNER, AGENT, seed, uuid, bakuToday, R1, R2 } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString();
  db.appts = [];
  const mk = (rid, time, dur, name, phone, conf) => db.appts.push({ id: uuid(), reader_id: rid, date: bakuToday(0), time, duration: dur, name, phone, price: 130, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: conf, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now });
  mk(R1, "09:00", 120, "Terane", "+994 55 717 12 34", true); mk(R2, "12:00", 90, "Maya", "0705029298", false);
  const s = await open(OWNER, { db, clock: bakuToday(0) + "T10:00:00Z", viewport: { width: 390, height: 844 } });   // 14:00 in Baku: the 09:00 session is over («Oldu») whatever the hour of the run
  try {
    const p = s.page;
    // a phone that had «Bütün gün» (the previous default) and «Böyük»
    await p.evaluate(() => { localStorage.setItem("ruqya.fit", "1"); localStorage.setItem("ruqya.hour", "111"); localStorage.removeItem("ruqya.view18"); });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3300);
    const cal = () => p.evaluate(() => {
      const c = document.getElementById("cal"), col = c.querySelector(".col"), foot = c.querySelector(".cal-foot");
      const blocks = [...c.querySelectorAll(".ev")].map((e) => ({ name: [...e.firstElementChild.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(""), mark: (e.querySelector("b i.ok, .okm") || {}).textContent || "", lines: [...e.children].filter((x) => getComputedStyle(x).display !== "none").map((x) => x.textContent) }));
      return { fit: c.classList.contains("fit"), hour: parseFloat(getComputedStyle(col).backgroundSize.split(" ")[1]), colW: Math.round((parseFloat(c.querySelector(".cal-in").style.minWidth) - 54) / c.querySelectorAll(".col").length), /* the chosen width (columns may grow to fill the screen) */ topNames: c.querySelectorAll(".cal-head .ch").length, foot: !!foot && foot.querySelectorAll('[data-act="filter"]').length, footBottom: foot && Math.round(foot.getBoundingClientRect().bottom - c.getBoundingClientRect().bottom), blocks };
    });
    const g = await cal();
    // 09.12 (owner): the default is the new «Bütün gün» — 09:00…22:00 on one screen (40 px an hour on 390×844), the
    // letters and columns as usual (not the old «Bütün gün» of 17.11 with tiny letters and every specialist squeezed in)
    check(!g.fit && g.hour >= 36 && g.hour <= 52, "default: 09:00–22:00 on one screen, not the old squeezed «Bütün gün»: " + JSON.stringify({ fit: g.fit, hour: g.hour }));
    check(g.colW === 67, "one fixed width (09.12 19:01: 5 specialists a screen by default — 67 px on 390): " + g.colW);
    check(g.topNames === 0 && g.foot === 2 && Math.abs(g.footBottom) <= 1, "names at the bottom in «Kiçik» too: " + JSON.stringify({ top: g.topNames, foot: g.foot, at: g.footBottom }));
    const t = g.blocks.find((b) => b.name === "Terane"), m = g.blocks.find((b) => b.name === "Maya");
    // 08.12 (approved new look): the status in a word instead of the ✅ mark; the agent's name is no longer in the block
    // 09.12 (owner): the name, the status and who wrote it («Yazdı: …») — the phone no longer in the block
    // 09.12 17:01 (owner: «как раньше через эмодзи»): the status as a mark again (✅✅ took place); the word only for screen readers
    check(t && JSON.stringify(t.lines.slice(1)) === JSON.stringify(["Oldu\u2705\u2705", "Yazdı: Nurlana"]), "block: name, status mark, who wrote it: " + JSON.stringify(t && t.lines));
    const all = g.blocks.map((b) => b.lines.join("|")).join(" ");
    check(!/\b\d\d:\d\d\b/.test(all), "no time in any block (09.12: «Yazdı: …» is wanted again, owner): " + all);
    // 08.12: Görünüş has no block size choice; a phone that had «Böyük» + «Geniş» chosen draws the default too
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="view"]'); await p.waitForTimeout(300);
    const vt = await p.textContent("#main");
    check(!(await p.$('[data-act="hourh"]')) && !(await p.$('[data-act="colw"]')) && (await p.$$('[data-act="calsize"]')).length === 3, "Görünüş: the old choices are gone, the new «Təqvimin ölçüsü» is there (09.12): " + vt.slice(0, 200));
    await p.evaluate(() => { localStorage.setItem("ruqya.hour", "111"); localStorage.setItem("ruqya.colw", "130"); localStorage.setItem("ruqya.view18", "1"); localStorage.setItem("ruqya.fit", "0"); });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3300);
    const b = await cal();
    check(!b.fit && b.hour === g.hour && b.colW === 67, "an old «Böyük» + «Geniş» choice: the default size all the same: " + JSON.stringify({ fit: b.fit, hour: b.hour, w: b.colW }));
    check(await p.evaluate(() => ["ruqya.fit", "ruqya.hour", "ruqya.colw", "ruqya.view18"].every((k) => localStorage.getItem(k) === null)), "the old choice is forgotten on the phone");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
