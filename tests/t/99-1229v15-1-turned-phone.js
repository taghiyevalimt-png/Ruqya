// 29.12: the phone is turned (or the window is made narrower / wider: split screen, a tablet, a computer) while the calendar is
// open: the columns change their width, but the names and the lines under them kept the sizes and the «hidden» marks measured
// for the old width: names cut on the narrow screen, the number and the agent missing on the wide one. The turned calendar must
// look exactly as one opened at that size.
const L = require("../lib"), { check } = L;
const DAY = "2026-12-29", CLOCK = "2026-12-29T08:10:00Z";
const NAMES = ["Aysel", "Rəşad Əliyev", "Gülnarə Məmmədova", "Məhəmmədəmin Abdulrəhmanzadə", "Səbinə Hüseynova-Cəfərli", "Zərifə Ağamalıyeva Nüsrətqızı"];
function db0() {
  const db = L.seed(); db.appts = []; db.readers.push({ ...db.readers[0], id: "aaaaaaaa-0000-4000-8000-000000000003", name: "Nurlan", color: "#6e4b33" });
  const mk = (r, time, duration, i) => db.appts.push({ id: "bbbbbbbb-0000-4000-8000-" + String(db.appts.length + 1).padStart(12, "0"), reader_id: r.id, date: DAY, time, duration, name: NAMES[i % NAMES.length], phone: "050 234 56 " + (10 + db.appts.length), price: 0, share: 0, note: "",
    settled: false, confirmed: i % 2 === 0, place: "ofis", follow: 0, service: "Ruqya", status: "wait", hold_until: null, created_by: L.AGENT, created_at: "2026-12-28T08:00:00Z", updated_at: "2026-12-28T08:00:00Z" });
  db.readers.forEach((r, k) => [["12:00", 30], ["12:30", 45], ["13:30", 60], ["15:00", 90], ["17:00", 60], ["17:30", 60]].forEach((x, i) => mk(r, x[0], x[1], i + k)));
  return db;
}
const look = (p) => p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => { const b = e.querySelector("b"), r = e.getBoundingClientRect(), q = b.getBoundingClientRect();
  return { n: b.textContent, w: Math.round(r.width), fs: getComputedStyle(b).fontSize, vert: e.classList.contains("vnm"), lines: [...e.querySelectorAll(".fx")].filter((x) => getComputedStyle(x).display !== "none").length, cut: b.scrollWidth > b.clientWidth + 1 || q.top + b.scrollHeight > r.bottom + 3 }; }));
const start = async (w, h) => { const s = await L.open(L.AGENT, { db: db0(), clock: CLOCK, viewport: { width: w, height: h } }); await s.page.locator("#cal .ev").first().waitFor({ timeout: 20000 }); await s.page.waitForTimeout(1200); return s; };
module.exports = async () => {
  const bad = [];
  for (const [a, b, how] of [[[780, 360], [360, 780], "day"], [[360, 780], [780, 360], "day"], [[360, 780], [780, 360], "window"], [[1280, 800], [500, 800], "tab"]]) {
    const s = await start(...a), f = await start(...b);
    try {
      const p = s.page, tag = how + " " + a.join("x") + " → " + b.join("x");
      if (how === "window") { await p.click('#top [data-act="month"]'); await p.locator("#sheet .mgrid").waitFor(); }
      if (how === "tab") { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500); }
      await p.setViewportSize({ width: b[0], height: b[1] }); await p.waitForTimeout(900);
      if (how === "window") await p.click('#sheet [data-act="close"]');
      if (how === "tab") await p.click('#tabs [data-tab="day"]');
      await p.waitForTimeout(1200);
      const x = await look(p), y = await look(f.page);
      check(x.length === 18 && y.length === 18, tag + ": 18 blocks: " + x.length + " / " + y.length);
      const d = x.map((o, i) => [o, y[i]]).filter(([o, q]) => JSON.stringify(o) !== JSON.stringify(q));
      if (d.length) bad.push(tag + ": " + d.length + " of 18 blocks differ; names cut " + x.filter((o) => o.cut).length + " (opened so: " + y.filter((o) => o.cut).length + "); e.g. " + JSON.stringify(d[0]));
      check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); await f.close(); }
  }
  check(!bad.length, bad.join("\n"));
};
