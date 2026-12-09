// 08.12 (owner, screenshot: two wide columns on a phone): «Размер блоков слишком большой. Поменьше сделай, и чтобы при
// открытии хотя бы 3 специалиста было видно, их блоки». The hour is 54 px (was 72), the name 15 px (was 16), status and
// phone 13 px; the column width comes from the screen, so at least 3 specialists are wholly in sight on any phone
// (320–430 px) when there are more of them; a long phone number is written smaller rather than hidden where it fits.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  for (const w of [320, 360, 390, 430]) {
    const db = L.seed(), t = L.bakuToday(), now = new Date().toISOString(), ids = [L.R1, L.R2];
    for (const n of ["Loğman", "Zeyd", "Mirsahib"]) { const id = L.uuid(); ids.push(id); db.readers.push({ id, name: n, archived: false, created_at: "2026-11-05T00:00:00Z", color: "#4a7fc9", price: 0, share: 0 }); }
    db.appts = [];
    const mk = (rid, time, dur, name, phone, st, conf) => db.appts.push({ id: L.uuid(), reader_id: rid, date: t, time, duration: dur, name, phone, price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: conf, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
    mk(ids[0], "10:00", 60, "Leyla", "+994 50 210 29 26", "wait", true); mk(ids[1], "10:00", 90, "Rəvanə", "0513930928", "cancel", false); mk(ids[2], "11:00", 60, "Yasəmən", "0776147374", "wait", false);
    // 09.12: these sizes are «Orta» in Ayarlar → Görünüş (the default is now «Bütün gün», 99-1209-big-calendar.js)
    const s = await L.open(L.OWNER, { db, clock: t + "T05:30:00Z", viewport: { width: w, height: 760 }, init: [() => localStorage.setItem("ruqya.calsize", "m"), 0] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
      const g = await p.evaluate(() => { const cols = [...document.querySelectorAll("#cal .col")].map((c) => c.getBoundingClientRect()); const ev = document.querySelector("#cal .ev");
        const one = [...document.querySelectorAll("#cal .ev")].find((e) => /Yasəmən/.test(e.textContent));
        return { n: cols.length, vis: cols.filter((r) => r.left >= 0 && r.right <= innerWidth + 1).length, hourPx: one ? one.getBoundingClientRect().height : 0, nameFs: parseFloat(getComputedStyle(ev.querySelector("b")).fontSize), pageW: document.documentElement.scrollWidth }; });
      check(g.n === 5 && g.vis >= 3, w + ": at least 3 of 5 specialists wholly in sight: " + JSON.stringify(g));
      check(g.hourPx >= 50 && g.hourPx <= 56, w + ": a one-hour block is about 54 px tall (was 72): " + g.hourPx);
      check(g.nameFs <= 15, w + ": the name 15 px at most: " + g.nameFs);
      check(g.pageW <= w, w + ": the page itself does not scroll sideways");
      // 09.12 (owner): no phone in a block any more — the name, the status and «Yazdı: …» (99-1209-block-writer.js)
      check(await p.evaluate(() => !document.querySelector("#cal .ev .num")), w + ": no phone number in the blocks");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
