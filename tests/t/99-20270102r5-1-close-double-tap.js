// 02.01.2027: a double tap that closes a window over the calendar: the second touch fell on what lay under it — «×» of a new booking opened a
// new empty form, a tap outside the window a form or a booking, «Yalnız bu gün» of a break whatever stood there. One double tap is one
// action; a tap at the same place a moment later still counts.
const { open, check, seed, R1, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20"; Object.assign(db.appts[0], { date: day, time: "20:00" });
  db.breaks.push({ id: "b0000000-0000-4000-8000-000000000001", title: "Nahar", start_time: "13:00", end_time: "14:00", reader_id: R1, days: null, date_from: "2027-01-04", date_to: null, skip: null, mday: null, created_at: "2027-01-04T00:00:00Z" });
  const s = await open(AGENT, { db, clock: day + "T05:10:00Z", viewport: { width: 390, height: 760 } });
  try {
    const p = s.page, bad = []; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(800);
    const shut = () => p.evaluate(() => document.getElementById("overlay").hidden);
    // two touches at one place 110 ms apart, with the time of the touches themselves (a busy computer does not stretch it)
    const tap2 = (q, xy) => p.evaluate(([q, xy]) => new Promise((res) => { const r = q && document.querySelector(q).getBoundingClientRect(), x = xy ? xy[0] : r.left + r.width / 2, y = xy ? xy[1] : r.top + r.height / 2;
      const t0 = performance.now(), hit = (d) => { const ev = new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperty(ev, "timeStamp", { value: t0 + d }); document.elementFromPoint(x, y).dispatchEvent(ev); }; hit(0); setTimeout(() => { hit(110); res([x, y]); }, 110); }), [q, xy]);
    const clean = async (w) => { await p.waitForTimeout(800); if (await shut()) return; bad.push(w + " → " + (await p.innerText("#sheet")).replace(/\s+/g, " ").slice(0, 50)); await p.evaluate(() => document.querySelector('#sheet [data-act="close"]').click()); await p.waitForTimeout(900); };
    await p.click("#fab"); await p.waitForTimeout(900); const at = await tap2('#sheet [data-act="close"]'); await clean("«×»");
    await p.mouse.click(at[0], at[1]); await p.waitForTimeout(800); check(!(await shut()), "a tap at the same place later opens what is there"); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector("#cal .ev").click()); await p.waitForTimeout(900); const top = await p.evaluate(() => document.getElementById("sheet").getBoundingClientRect().top);
    if (top > 200) { await tap2(null, [250, top - 25]); await clean("outside the window"); } else { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(900); }
    await p.evaluate(() => document.querySelector('#cal [data-act="brk-one"]').click()); await p.waitForTimeout(900); await p.click('#sheet [data-act="brk-del"]'); await p.waitForTimeout(700);
    await tap2('#sheet [data-act="brk-scope"][data-id="one"]'); await clean("«Yalnız bu gün»");
    check((db.breaks[0].skip || []).join() === day, "the break is taken off this day only: " + JSON.stringify(db.breaks));
    check(!bad.length, "a second touch opened a window: " + bad.join("; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
