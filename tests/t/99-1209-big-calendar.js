// 09.12 (owner, screenshot with red lines): «эти части внутри красных линий убери или сделай максимально меньше, чтобы
// календарь был большим… в настройках добавь изменение размера блоков и календаря, чтобы можно было даже смотреть весь
// календарь с 9:00 до 22:00 сразу… Дефолтным для всех сделай тот размер, при котором с 9 до 22 всё видно»; and «цвета
// блоков какие-то мертвые, более живыми пусть будут».
// - by default 09:00…22:00 is wholly in sight on any phone (667…844 px tall);
// - no day line under the week; the specialists' chips are in the row of filters (no row at the bottom);
// - the names under the columns in one thin line;
// - Ayarlar → Görünüş: «Təqvimin ölçüsü» (Bütün gün / Orta / Böyük) and how many specialists across (3 / 4 / 5);
// - the block colours more saturated than the colour chosen, white text still readable (≥ 4.5).
const L = require("../lib");
const { check } = L;
const hsl = (c) => { const m = c.match(/\d+/g).map(Number).map((x) => x / 255), mx = Math.max(...m), mn = Math.min(...m), l = (mx + mn) / 2, d = mx - mn; return { s: d ? (l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)) : 0 }; };
const lum = (c) => { const m = c.match(/\d+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
module.exports = async () => {
  for (const [w, h] of [[390, 844], [360, 740], [375, 667]]) {
    const db = L.seed(); db.readers[0].color = "#4e5f3a";
    for (const n of ["Loğman", "Zeyd", "Rizvan"]) db.readers.push({ id: L.uuid(), name: n, archived: false, created_at: "2026-11-05T00:00:00Z", color: "", price: 0, share: 0 });
    const s = await L.open(L.OWNER, { db, clock: L.bakuToday() + "T07:30:00Z", viewport: { width: w, height: h } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
      const g = await p.evaluate(() => { const c = document.getElementById("cal"), cr = c.getBoundingClientRect(), foot = c.querySelector(".cal-foot").getBoundingClientRect();
        const ax = [...c.querySelectorAll(".axis span")].filter((e) => { const r = e.getBoundingClientRect(); return r.top >= cr.top - 1 && r.bottom <= foot.top + 1; }).map((e) => e.textContent);
        const ev = c.querySelector(".ev"); return { ax, foot: foot.height, top: document.getElementById("top").getBoundingClientRect().height, dsum: !!document.querySelector(".dsum"), cal: Math.round(cr.height),
          evbg: getComputedStyle(ev).backgroundColor, calf: [...document.querySelectorAll("#main .calf .chip")].map((x) => x.textContent.trim()) }; });
      const tag = w + "x" + h + ": ";
      check(g.ax.indexOf("09:00") >= 0 && g.ax.indexOf("22:00") >= 0, tag + "09:00 … 22:00 wholly in sight by default: " + JSON.stringify([g.ax[0], g.ax[g.ax.length - 1]]));
      check(!g.dsum && g.top <= 140 && g.foot <= 34, tag + "no day line, a low top, a thin line of names: " + JSON.stringify([g.top, g.foot]));
      check(g.cal >= h * 0.57, tag + "the calendar is most of the screen: " + g.cal + " of " + h);
      check(/^Hamısı \d+$/.test(g.calf[1]), tag + "the count is on «Hamısı»: " + JSON.stringify(g.calf));
      check(hsl(g.evbg).s > hsl("rgb(78,95,58)").s + 0.15 && 1.05 / (lum(g.evbg) + 0.05) >= 4.5, tag + "a livelier block colour, white text readable: " + g.evbg);
      if (w === 390) {
        // one specialist chosen: the row of specialists at the bottom (09.12 17:01, owner: «aşağı daha rahat idi»), none at the top
        await p.click('#cal .cal-foot .fn >> nth=1'); await p.waitForTimeout(700);
        const f = await p.evaluate(() => ({ sp: !document.getElementById("spbar").hidden, top: document.querySelectorAll("#main .calf .chip.sp,#main .calf .chip.spall").length, chips: [...document.querySelectorAll('#spbar [data-act="filter"]')].map((x) => x.textContent.trim() + (x.getAttribute("aria-pressed") === "true" ? "*" : "")), cols: document.querySelectorAll("#cal .col").length }));
        check(f.sp && !f.top && f.cols === 1 && f.chips.length === 6 && f.chips.some((x) => /\*$/.test(x)), "one specialist chosen: his name chosen in the row at the bottom, none at the top: " + JSON.stringify(f));
        await p.click('#spbar [data-act="filter"][data-id="all"]'); await p.waitForTimeout(600);
        check(await p.evaluate(() => document.querySelectorAll("#cal .col").length) === 5, "«Hamısı» brings every specialist back");
        // Ayarlar → Görünüş
        await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await L.goSec(p, "view", "set-sec"); await p.waitForTimeout(400);
        const st = await p.evaluate(() => [[...document.querySelectorAll('[data-act="calsize"]')].map((b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")), [...document.querySelectorAll('[data-act="calcols"]')].map((b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : ""))]);
        check(JSON.stringify(st) === JSON.stringify([["Bütün gün*", "Orta", "Böyük"], ["3", "4", "5*"]]), "the size choices, «Bütün gün» and 5 by default (09.12 19:01, owner): " + JSON.stringify(st));
        await p.click('[data-act="calsize"][data-id="m"]'); await p.click('[data-act="calcols"][data-id="4"]'); await p.waitForTimeout(300);
        await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(1200);
        const m = await p.evaluate(() => { const a = [...document.querySelectorAll("#cal .axis span")]; const col = document.querySelector("#cal .col"); return { hour: Math.round(a[1].getBoundingClientRect().top - a[0].getBoundingClientRect().top), colW: Math.round(col.getBoundingClientRect().width), ls: [localStorage.getItem("ruqya.calsize"), localStorage.getItem("ruqya.calcols")] }; });
        check(m.hour === 54 && Math.abs(m.colW - Math.floor((390 - 54) / 4)) <= 2 && m.ls.join() === "m,4", "«Orta» = 54 px an hour, 4 specialists across, kept on this phone: " + JSON.stringify(m));
        await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
        check(await p.evaluate(() => { const a = [...document.querySelectorAll("#cal .axis span")]; return Math.round(a[1].getBoundingClientRect().top - a[0].getBoundingClientRect().top); }) === 54, "the choice stays after a reload");
      }
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
