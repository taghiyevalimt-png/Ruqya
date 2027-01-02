// 02.01.2027 (round 10, helper 2): «Günün siyahısı» opened from an old day on the screen and «‹» to a day before the loaded weeks: every
// specialist had «Qəbul yoxdur» (also in the WhatsApp text) although the day has bookings. Now that week is loaded; while it is not, no list is shown.
const { open, check, seed, uuid, OWNER, AGENT, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(), bad = [], ok = (c, m) => { if (!c) bad.push(m); }, now = "2026-11-10T08:00:00Z";
  db.appts = ["2026-11-20", "2026-11-22"].map((d) => ({ id: uuid(), reader_id: R1, date: d, time: "10:00", duration: 60, name: "Köhnə " + d.slice(8), phone: "050 234 56 78", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }));
  const s = await open(OWNER, { db, clock: "2027-01-08T06:00:00Z" }), p = s.page; p.setDefaultTimeout(10000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    // the loaded weeks begin on 24.11 (a week before the 1st of last month); Tuesday 24.11 on the screen loads from Monday 23.11
    for (let i = 0; i < 90 && await p.evaluate(() => document.getElementById("cal").dataset.d) !== "2026-11-24"; i++) { await p.click('[data-act="shift"][data-n="-1"]'); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 15)))); }
    ok(await p.evaluate(() => document.getElementById("cal").dataset.d) === "2026-11-24", "the old day is on the screen"); await p.waitForTimeout(700);
    await p.locator('#main [data-act="daylist"]').first().click(); await p.locator("#sheet .dlist").first().waitFor(); await p.waitForTimeout(600);
    const back = async () => { await p.click('#sheet [data-act="dl-day"][data-n="-1"]'); }, txt = () => p.locator("#sheet").innerText();
    await back(); await p.waitForTimeout(600); ok(/23 noyabr/.test(await txt()) && /Qəbul yoxdur/.test(await txt()), "23.11 is loaded and empty");
    let hold = true; await p.route(/\/rest\/v1\/appts.*date=gte\.2026-11-16/, async (r) => { while (hold) await new Promise((x) => setTimeout(x, 30)); await r.fallback(); });
    await back(); await p.waitForTimeout(300); ok(!/Qəbul yoxdur/.test(await txt()) && await p.locator("#sheet a.wa").count() === 0, "22.11 before it is loaded: no false «Qəbul yoxdur», nothing to send: " + (await txt()).slice(0, 200));
    hold = false; await p.waitForTimeout(900); ok(/Köhnə 22/.test(await txt()), "22.11 loaded by itself: " + (await txt()).slice(0, 200));
    await p.waitForTimeout(300); await back(); await p.waitForTimeout(600); await back(); await p.waitForTimeout(700); ok(/Köhnə 20/.test(await txt()) && /K%C3%B6hn%C9%99%2020/.test(await p.locator("#sheet a.wa").first().getAttribute("href")), "20.11 too, also in the WhatsApp text");
    // no line: said so
    await p.unroute(/\/rest\/v1\/appts.*date=gte\.2026-11-16/); await p.route(/\/rest\/v1\/appts.*date=gte\.2026-11-09/, (r) => r.abort());
    for (let i = 0; i < 5; i++) { await back(); await p.waitForTimeout(600); } ok(/15 noyabr/.test(await txt()) && /yükləmək olmadı/.test(await txt()) && !/Qəbul yoxdur/.test(await txt()), "15.11 not read: said so: " + (await txt()).slice(0, 250));
    check(!bad.length, bad.join(" | ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
