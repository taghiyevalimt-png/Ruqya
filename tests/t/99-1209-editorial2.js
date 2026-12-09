// 09.12 (owner, «Editorial 2.0» from the mock-up: «Мне нравится, сделай всё сразу»):
// - the day in one line under the week: sessions · not confirmed · free windows; a dot on days with bookings to confirm;
// - the calendar: the name in the serif (no time in a block — owner 18.11, 99-uniform-view), the hours in italics, «now» as a time on the hours'
//   side, under each column the specialist's initial in his colour and his sessions of the day;
// - the bottom bar a floating pill: the open tab with its name, the others a picture (names kept for screen readers);
// - a booking's window: initials, name, number, the time big, «Tarixçə» (the last visits);
// - Statistika: the numbers big in the serif, a bar per person and a column per day over «Kim neçə seans yazıb»;
// - Pasiyentlər: how many in the top, initials and the next / last visit in each row.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(), now = t + "T04:00:00Z"; db.appts = [];
  const ago = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const mk = (rid, date, time, dur, name, phone, st, conf, cr) => db.appts.push({ id: L.uuid(), reader_id: rid, date, time, duration: dur, name, phone, price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: conf, place: "ofis", follow: 0, created_by: L.AGENT, created_at: cr || now, updated_at: now });
  mk(L.R1, ago(20), "10:00", 60, "Aysel Məmmədova", "050 111 22 33", "wait", true, ago(21) + "T08:00:00Z");
  mk(L.R1, t, "10:00", 90, "Aysel Məmmədova", "050 111 22 33", "wait", true); mk(L.R2, t, "11:00", 60, "Rəşad", "055 222 33 44", "wait", false); mk(L.R1, t, "13:00", 60, "Günay", "070 333 44 55", "cancel", false);
  const wd = ((new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7) + 1; db.app_settings = [{ id: "work", value: { r: { [L.R2]: { [wd]: ["10:00", "18:00"] } } } }];
  const s = await L.open(L.OWNER, { db, clock: t + "T05:20:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
    const g = await p.evaluate(() => { const q = (x) => document.querySelector(x);
      const tabs = [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden).map((b) => ({ t: b.dataset.tab, on: b.getAttribute("aria-current") === "page", fs: parseFloat(getComputedStyle(b).fontSize), txt: b.textContent.trim(), w: b.getBoundingClientRect().width }));
      const ev = [...document.querySelectorAll("#cal .ev")].find((e) => /Aysel/.test(e.textContent));
      return { sum: q("#top .dsum") && [...q("#top .dsum").children].map((e) => e.textContent.trim()).join(" "), dot: !!q("#top .wsd.udot"), evt: ev && ev.querySelector(".evt") && ev.querySelector(".evt").textContent, evFont: ev && getComputedStyle(ev.querySelector("b")).fontFamily,
        hourStyle: getComputedStyle(q("#cal .axis span")).fontStyle, nowt: q("#cal .axis b.nowt") && q("#cal .axis b.nowt").textContent, foot: [...document.querySelectorAll("#cal .cal-foot .fn")].map((b) => b.textContent.replace(/\s+/g, " ").trim()), fm: !!q("#cal .cal-foot .fn .fm"), pill: q("#cal .cal-foot .fn .fnp") && getComputedStyle(q("#cal .cal-foot .fn .fnp")).backgroundColor, tabs }; });
    // 09.12 (owner, red lines): the day line is gone — the count is on «Hamısı» (99-1209-big-calendar.js)
    check(g.sum === null && !g.dot, "no day line and no week strip (owner 09.12): " + g.sum);
    check(!g.evt && /Noto Serif/.test(g.evFont) && g.hourStyle === "italic" && g.nowt === "09:20", "the calendar: no time in the block, the serif name, italic hours, now on the side: " + JSON.stringify([g.evt, g.hourStyle, g.nowt]));
    // 09.12 13:35 (owner): no initials in circles; the name on a pill in the specialist's colour
    check(!g.fm && /^rgb/.test(g.pill || "") && g.foot.some((x) => /^Əli 1$/.test(x)) && g.foot.some((x) => /^İlkin 1$/.test(x)), "the name in its colour and the day's sessions under each column, no initial: " + JSON.stringify([g.foot, g.pill]));
    const on = g.tabs.find((x) => x.on), off = g.tabs.filter((x) => !x.on);
    check(on && on.fs >= 12 && on.w > 90 && off.every((x) => x.fs === 0 && x.txt.length > 0 && x.w >= 44 && x.w < on.w), "the bar: the open tab with its name, the others a picture (the name kept): " + JSON.stringify(g.tabs));
    // the booking's window
    await p.click("#cal >> text=Aysel"); await p.locator("#sheet .vhist").waitFor();
    const c = await p.evaluate(() => ({ mono: !!document.querySelector("#sheet .vmono"), time: document.querySelector("#sheet .vtime").textContent, hist: document.querySelectorAll("#sheet .vhist .vh1").length, pill: document.querySelector("#sheet .vpill").textContent }));
    check(!c.mono && c.time === "10:00" && c.hist === 2 && /2-ci gəliş/.test(c.pill), "the booking's window: no initials (13:35), the time, the last visits, which visit: " + JSON.stringify(c));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // Statistika
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(900); await L.goSec(p, "cweek"); await p.waitForTimeout(800);
    const st = await p.evaluate(() => ({ big: getComputedStyle(document.querySelector("#main .pay.todaysum b.num")).fontFamily, bars: document.querySelectorAll("#main .sviz .sb").length, days: document.querySelectorAll("#main .schart .sc").length, table: !!document.querySelector("#main .pay.sess table") }));
    check(/Noto Serif/.test(st.big) && st.bars >= 1 && st.days === 7 && st.table, "Statistika: serif numbers, a bar per person, 7 day columns, the table kept: " + JSON.stringify(st));
    // Pasiyentlər
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(900);
    const pt = await p.evaluate(() => ({ n: document.querySelector("#top .bigt b") && document.querySelector("#top .bigt b").textContent, mono: document.querySelectorAll("#plist .pmono").length, when: [...document.querySelectorAll("#plist .pwhen")].map((e) => e.textContent) }));
    check(pt.n === "3" && pt.mono === 0 && pt.when.some((x) => /növbəti: bugün 10:00/.test(x)), "Pasiyentlər: the count, no initials (13:35), the next visit: " + JSON.stringify(pt));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
