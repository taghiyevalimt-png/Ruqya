// 22.12 (owner): the 🚫 sign is seen whole on every block — 320 px, four bookings side by side, 30 minutes, a very long name, the whole
// day on one screen («Bütün gün») — and the red line is readable (4.5:1) and inside the window in both looks, az and ru.
const { open, check, OWNER, AGENT, seed, R1, R2, bakuToday, uuid } = require("../lib");
const now = new Date().toISOString();
const row = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(), time: "10:00", duration: 90, name: "X", phone: "", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
module.exports = async () => {
  const bad = [], N = [["Superlongnamewithoutanyspacesatallwhichneverbreaks", "0501110001"], ["Əbdürrəhman Hacıməmmədzadə oğlu Məhəmmədəlibəyov", "0501110002"], ["Li", "0501110003"], ["Aysel Məmmədova", "0501110004"]];
  const data = () => { const db = seed(); db.appts = [];
    N.forEach(([name, phone], i) => { for (const d of [-2, -3]) db.appts.push(row({ name, phone, date: bakuToday(d), status: "cancel", time: "1" + i + ":00" }));
      if (i % 2) for (let k = 0; k < 5; k++) db.appts.push(row({ name, phone, date: bakuToday(-10 - k), time: "1" + i + ":00" }));
      for (const r of [R1, R2]) { db.appts.push(row({ name, phone, reader_id: r, time: "09:00", confirmed: true })); db.appts.push(row({ name, phone, reader_id: r, time: ["11:00", "12:00", "13:00", "14:00"][i], duration: 30, confirmed: i > 1 })); db.appts.push(row({ name, phone, reader_id: r, time: ["15:00", "16:30", "18:00", "19:30"][i] })); } });
    return db; };
  for (const [w, lang, look, fit] of [[320, "ru", "sand", 0], [390, "az", "night", 0], [320, "az", "night", 1], [390, "ru", "sand", 1]]) {
    const tag = [w, lang, look, fit ? "whole day" : "usual"].join(" ");
    const s = await open(OWNER, { db: data(), lang, bypassCSP: true, viewport: { width: w, height: 640 }, init: [(l) => localStorage.setItem("ruqya.look3", l), look] }), p = s.page;
    try {
      if (fit) { await s.context.route(s.base, async (r) => { const a = await r.fetch(), t = await a.text(); if (!t.includes("FIT=false;HOUR=45;")) bad.push("the test is wrong: no FIT switch"); await r.fulfill({ response: a, body: t.replace("FIT=false;HOUR=45;", "FIT=true;HOUR=45;") }); }); await p.goto(s.base); }
      await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2200);
      const g = await p.evaluate(() => ({ fit: document.getElementById("cal").classList.contains("fit"), l: [...document.querySelectorAll("#cal .ev")].map((e) => { const i = e.querySelector(".cxs"), a = e.getBoundingClientRect(), b = i && i.getBoundingClientRect(); return { t: e.textContent.slice(0, 24), c: e.className, ok: !!b && b.width >= 5 && b.height >= 5 && b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1, b: b && [b.left - a.left, b.top - a.top, a.right - b.right, a.bottom - b.bottom].map((x) => Math.round(x)).join() }; }) }));
      if (g.fit !== !!fit || g.l.length !== 24) bad.push(tag + ": calendar " + g.fit + " " + g.l.length);
      for (const x of g.l) if (!x.ok) bad.push(tag + ": the sign is cut: " + JSON.stringify(x));
      if (!fit) { if (!g.l.some((x) => /vnm/.test(x.c)) || !g.l.some((x) => /tiny/.test(x.c))) bad.push(tag + ": no narrow or no short block to test");
        await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400);
        const o = await p.evaluate(() => [...document.querySelectorAll("#main .card .cxs")].filter((i) => { const a = i.closest(".card").getBoundingClientRect(), b = i.getBoundingClientRect(); return b.width < 10 || b.right > a.right || b.left < a.left; }).length); if (o) bad.push(tag + ": list, signs cut " + o);
        await p.locator("#main .who").first().click(); await p.waitForTimeout(600);
        for (const step of ["booking", "patient"]) { if (step === "patient") { await p.click("#sheet .pglance"); await p.waitForTimeout(600); }
          const c = await p.evaluate(() => { const e = document.querySelector("#sheet .cxal"); if (!e) return null; const rgb = (x) => x.match(/[\d.]+/g).map(Number), L = (x) => { const v = x.map((q) => { q /= 255; return q <= 0.03928 ? q / 12.92 : Math.pow((q + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
            const k = getComputedStyle(e), f = rgb(k.color), b = rgb(k.backgroundColor), sh = document.getElementById("sheet"), r = e.getBoundingClientRect(), q = sh.getBoundingClientRect(), a = L(f), d = L(b); return { ratio: (Math.max(a, d) + 0.05) / (Math.min(a, d) + 0.05), opaque: b.length === 3, red: f[0] > f[1] * 1.4 && f[0] > f[2] * 1.4, over: sh.scrollWidth - sh.clientWidth, inside: r.left >= q.left && r.right <= q.right && r.bottom <= innerHeight, weight: +k.fontWeight }; });
          if (!c || c.ratio < 4.5 || !c.opaque || !c.red || c.over > 1 || !c.inside || c.weight < 600) bad.push(tag + ", " + step + ": " + JSON.stringify(c)); } }
      check(!s.errors.length, tag + ": " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
