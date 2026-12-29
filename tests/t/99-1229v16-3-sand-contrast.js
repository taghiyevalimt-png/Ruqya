// 29.12 (v16): «Qum» — «Yadda saxlanmayan qəbul», «rol gözləyir» (brown on brown, 2.2:1) and the labels «Uğurlu», «Ləğv etdi», «Gəlmədi»,
// «Gözlənilir» (2.4–3.4:1) could hardly be read. Every one of them, in both looks, at least 4.5:1 on what is really under it.
const { open, check, OWNER, AGENT, R1, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const bad = [], seen = new Set();
  for (const look of ["sand", "night"]) {
    const db = seed(), b = db.appts[0], now = new Date().toISOString(); db.appts = [];
    ["wait", "cancel", "noshow", "paid"].forEach((st, i) => db.appts.push({ ...b, id: uuid(), status: st, date: bakuToday(st === "wait" ? 2 : -2 - i), time: "12:00", phone: "050 234 56 78" }));
    db.staff.push({ id: uuid(), name: "Yeni", role: null, want: "agent", created_at: now, hide_stats: false });
    const s = await open(OWNER, { db, init: [(l) => localStorage.setItem("ruqya.look3", l), look] }), p = s.page;
    const see = async (where) => { await p.waitForTimeout(500); for (const x of await p.evaluate(() => {
      const rgb = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; }, mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), lum = (c) => { const v = c.slice(0, 3).map((q) => { q /= 255; return q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      return [...document.querySelectorAll(".pill,.tag,.note.warnbox p,.visit.pend .pwho small")].filter((e) => e.offsetParent).map((e) => { const st = []; let base = null;
        for (let a = e; a && !base; a = a.parentElement) { const c = getComputedStyle(a), g = (c.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(rgb).filter((q) => q[3] >= 1); if (g.length) base = g[g.length - 1]; else { const q = rgb(c.backgroundColor); if (q[3] >= 1) base = q; else if (q[3] > 0) st.push(q); } }
        let u = base || rgb(getComputedStyle(document.documentElement).backgroundColor); while (st.length) u = mix(st.pop(), u); const x = lum(mix(rgb(getComputedStyle(e).color), u)), y = lum(u); return [e.className || "note", e.textContent.trim().slice(0, 30), (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)]; }); })) { seen.add(look + x[0]); if (x[2] < (look === "night" ? 4 : 4.5)) bad.push(look + " " + where + " «" + x[1] + "» " + x[0] + " " + x[2].toFixed(1)); } };
    try { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.click("#fab"); await p.fill("#f-name", "Yarımçıq Ad"); await p.keyboard.press("Escape"); await p.waitForTimeout(500);
      await p.click('#tabs [data-tab="patients"]'); await see("patients"); await p.locator('#main [data-act="patient"]').first().click(); await see("card"); await p.keyboard.press("Escape"); await p.waitForTimeout(450);
      await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await see("staff");
    } finally { await s.close(); }
  }
  for (const k of ["sandpill paid", "sandpill cancel", "sandpill noshow", "sandnote"]) check(seen.has(k), "not seen: " + k + " (" + [...seen].join(", ") + ")");
  check(!bad.length, bad.join("\n"));
};
