// Looks (02.01.2027): the hints inside the fields («Ad və ya telefon ilə axtar», «Fasilənin adı, məsələn: Namaz») were faded twice in «Gecə»
// (2.2–2.4:1), and in «Qum» the small headings of the sections («BU HƏFTƏ», «HESAB») were 2.3:1 — older staff could not read them.
// Measured on the picture itself: the strongest dots of the letters against their background.
const { open, check, OWNER } = require("../lib");
module.exports = async () => {
  const bad = [];
  for (const look of ["night", "sand"]) {
    const s = await open(OWNER, { clock: "2027-01-20T09:10:00Z", init: [(l) => { try { localStorage.setItem("ruqya.look3", l); } catch (e) {} }, look] }), p = s.page; p.setDefaultTimeout(30000);
    const lab = await s.context.newPage(); await p.bringToFront();
    const ratio = async (q, name, min) => {
      const r = await p.evaluate((q) => { const e0 = [...document.querySelectorAll(q)].filter((x) => x.offsetWidth)[0]; e0.scrollIntoView({ block: "center" }); const e = [...document.querySelectorAll(q)].filter((x) => x.offsetWidth)[0], b = e.getBoundingClientRect(); return { x: b.left + 6, y: b.top + (e.tagName === "INPUT" ? 8 : 0), width: Math.min(b.width - 12, 260), height: b.height - (e.tagName === "INPUT" ? 16 : 0) }; }, q);
      if (!(r.width > 20 && r.height > 5 && r.y > 0 && r.y < 800)) throw new Error(name + " is not on the screen " + JSON.stringify(r));
      const png = (await p.screenshot({ clip: r })).toString("base64");
      const c = await lab.evaluate(async (png) => { const i = new Image(); i.src = "data:image/png;base64," + png; await i.decode(); const k = document.createElement("canvas"); k.width = i.width; k.height = i.height; const g = k.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, k.width, k.height).data, L = [], n = {};
        const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); for (let j = 0; j < d.length; j += 4) { const l = 0.2126 * f(d[j]) + 0.7152 * f(d[j + 1]) + 0.0722 * f(d[j + 2]); L.push(l); const z = Math.round(l * 200); n[z] = (n[z] || 0) + 1; }
        const bg = +Object.keys(n).sort((a, b) => n[b] - n[a])[0] / 200; return L.map((l) => (Math.max(l, bg) + 0.05) / (Math.min(l, bg) + 0.05)).sort((a, b) => b - a)[20]; }, png);
      if (!(c >= min)) bad.push(look + ": " + name + " " + c.toFixed(2) + ":1");
    };
    try {
      await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(500);
      await p.click('#tabs [data-tab="patients"]'); await p.locator("#q").waitFor(); await p.waitForTimeout(500); await ratio("#q", "the hint of the search", 3.4);
      await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor(); await p.waitForTimeout(500); await ratio("#reg-phone", "the hint of «Qeydiyyat»", 3.4);
      await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(500); await ratio(".sthead h3.sec", "the heading of the period", 3.4);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.locator('[data-act="new-break"]').first().click(); await p.waitForFunction(() => { const e = document.getElementById("b-title"); return e && e.getBoundingClientRect().bottom < 800; }); await p.waitForTimeout(600); await ratio("#b-title", "the hint of a break's name", 3.4);
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
