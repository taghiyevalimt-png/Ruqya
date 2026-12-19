// 03.12 (owner): «Ləğv olunanlar» shows all cancelled bookings, not only the last two months (older ones are read when
// the block is opened, 300 at a time with «Daha çox göstər»; an older one opens and takes ✅ marks as usual).
// A cancelled booking marked «Satış edildi» is silver on the calendar (grid and list).
const { open, check, seed, uuid, bakuToday, OWNER, AGENT, R1 } = require("../lib");
const now = new Date().toISOString();
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(-3), time: "10:00", duration: 90, name: "", phone: "050 100 00 01", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
module.exports = async () => {
  const db = seed();
  const oldId = uuid();
  db.appts.push(
    ap({ name: "Yeni Ləğv" }),
    ap({ id: oldId, name: "Köhnə Ləğv", date: bakuToday(-100), follow: 1 }),
    ap({ name: "Köhnə Gəlib", date: bakuToday(-100), status: "wait", time: "12:00" }),
    ap({ name: "Satış Bu Gün", date: bakuToday(), time: "09:00", follow: 3 }),
  );
  for (let i = 0; i < 305; i++) db.appts.push(ap({ name: "Arxiv " + i, date: bakuToday(-200 - (i % 150)), time: "14:00", phone: "050 2" + String(i).padStart(6, "0") }));
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // the calendar: the sold one is silver
    const ev = await p.$$eval("#cal .ev", (e) => e.filter((x) => /Satış Bu Gün/.test(x.textContent)).map((x) => ({ cls: x.className, bg: getComputedStyle(x).backgroundImage })));
    check(ev.length === 1 && /\bsilv\b/.test(ev[0].cls) && !/\bcancel\b/.test(ev[0].cls) && /gradient/.test(ev[0].bg) && /195, 200, 207|163, 169, 178|238, 240, 243/.test(ev[0].bg), "silver on the calendar: " + JSON.stringify(ev));
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(500);
    check(/\bsilv\b/.test(await p.$eval("#main .card.compact:has-text('Satış Bu Gün')", (e) => e.className)), "silver in the day list too");
    await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
    // «Ləğv olunanlar»: all of them
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1500);
    let t = await p.textContent("#plist");
    // 19.12 (owner 18:26): «Satış edildi» (✅✅✅) is no longer a cancellation — it is not in this list
    check(/Köhnə Ləğv/.test(t) && /Yeni Ləğv/.test(t) && !/Satış Bu Gün/.test(t), "older cancelled ones are there, the sold one is not: " + t.slice(0, 300));
    check(!/Köhnə Gəlib/.test(t), "not the old visits that took place");
    check(!/Son iki ayın/.test(t) && /Cəmi 307 ləğv olunan qəbul/.test(t), "the count of all: " + (t.match(/Cəmi \d+[^.]*/) || [""])[0]);
    check(s.ctl.log.some((x) => /^GET \/rest\/v1\/appts\?/.test(x) && /status=in\.%28cancel%2Cnoshow%29|status=in\.\(cancel,noshow\)/.test(x) && /date=lt\./.test(x)), "only cancelled older rows are read: " + s.ctl.log.filter((x) => /status=in/.test(x)).join(" | "));
    // 09.12 (smoothness on old Android): the first 60 at once, then by 120 — by «Daha çox göstər» or by scrolling to the end
    check((await p.locator("#plist .card").count()) === 60 && (await p.locator('[data-act="cx-more"]').count()) === 1, "60 at first");
    await p.click('[data-act="cx-more"]'); await p.waitForTimeout(500);
    check((await p.locator("#plist .card").count()) === 180, "the button: 120 more");
    for (let i = 0; i < 6; i++) { await p.evaluate(() => { const m = document.getElementById("main"); m.scrollTop = m.scrollHeight; }); await p.waitForTimeout(400); }
    check((await p.locator("#plist .card").count()) === 307 && !(await p.locator('[data-act="cx-more"]').count()), "scrolled to the end: the rest, by itself");
    // the stats count all of them (all by Nurlana: ✅ 1, none 306; 19.12: no ✅✅✅ column — the sold one is not here)
    const row = await p.$$eval("#plist .cstat tbody tr", (tr) => tr.map((r) => [...r.children].map((c) => c.textContent.trim()).join(",")));
    check(row.length === 1 && row[0] === "Nurlana,1,0,306", "table over all: " + JSON.stringify(row));
    // an older one opens and takes a mark
    await p.click("#plist >> text=Köhnə Ləğv"); await p.waitForSelector("#sheet .folbtns");
    await p.click('#sheet [data-act="follow"][data-n="2"]'); await p.waitForTimeout(700);
    check(s.db.appts.find((x) => x.id === oldId).follow === 2, "the mark is saved on the older booking");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
