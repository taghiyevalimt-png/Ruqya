// 01.01.2027: after a long press (copies the number) the phone set its clock back: every tap on a booking in the calendar was taken for the end
// of that press and did nothing until the old time came again (a clock a day ahead: a day). The same with every button after «Qara siyahıya sal».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2027-02-10T08:00:00+00:00"; Object.assign(db.appts[0], { date: "2027-02-11", time: "13:00", created_at: at, updated_at: at });
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); const ev = p.locator('#cal .ev[data-id="' + db.appts[0].id + '"]').first(); await ev.waitFor({ timeout: 15000 });
    const open = async () => { await ev.click(); await p.waitForTimeout(700); return p.evaluate(() => /Test Pasiyent/.test((document.getElementById("sheet") || {}).innerText || "")); };
    check(await open(), "a tap opens the booking"); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(700);
    await ev.scrollIntoViewIfNeeded(); const b = await ev.boundingBox(); await p.mouse.move(b.x + 20, b.y + 10); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up(); await p.waitForTimeout(700);
    await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c && c.offsetParent) c.click(); }); await p.waitForTimeout(1200);
    await p.clock.setSystemTime(Date.parse("2027-02-11T08:50:00Z")); await p.waitForTimeout(300);
    check(await open(), "a tap opens the booking after the clock went 10 minutes back");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
