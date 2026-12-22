// 22.12: «Ayrıca kopyala» rows in «Gecə» (white text on grey); 320 px: the colours and long names ran out of the window, «Сохранить» out of its button.
const { open, check, OWNER, AGENT, R1, seed, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed(); db.staff[1].name = "Nurlana Çoxuzunsoyadlı-Hacıməmmədova"; db.appts[0].name = "Superlongnamewithoutanyspacesatallwhichneverbreaks"; db.appts[0].date = bakuToday(1);
  db.audit_log = [{ id: 5, at: new Date().toISOString(), uid: AGENT, tbl: "readers", op: "INSERT", row_id: R1, old: null, new: { name: "Əli" } }];
  const s = await open(OWNER, { db, lang: "ru", viewport: { width: 320, height: 568 }, init: [() => localStorage.setItem("ruqya.look3", "night"), null] });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); const bad = [];
    const sheetOver = async (n) => { await p.waitForTimeout(500); const v = await p.evaluate(() => { const e = document.getElementById("sheet"); return e.scrollWidth - e.clientWidth; }); if (v > 1) bad.push(n + ": window " + v + " px too wide"); };
    const shut = async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(450); };
    await p.click('[data-act="daylist"]'); await sheetOver("day list"); await shut();
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400); await p.click('[data-act="pf-open"]'); await sheetOver("filter"); await shut();
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500); await p.locator('[data-act="st-copy-one"]').first().click(); await p.waitForTimeout(500);
    const c = await p.evaluate(() => { const rgb = (x) => x.match(/[\d.]+/g).map(Number), over = (a, b) => { const k = a[3] == null ? 1 : a[3]; return [0, 1, 2].map((i) => a[i] * k + b[i] * (1 - k)); }, L = (x) => { const v = x.map((q) => { q /= 255; return q <= 0.03928 ? q / 12.92 : Math.pow((q + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const r = document.querySelector("#sheet .onerow"), sh = [48, 49, 71], bg = over(rgb(getComputedStyle(r).backgroundColor), sh), fg = over(rgb(getComputedStyle(r.querySelector("span")).color), bg), a = L(fg), b = L(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
    if (c < 4.5) bad.push("copy rows: contrast " + c.toFixed(2)); await shut();
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await p.click('#top [data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(300);
    await p.locator('[data-act="color"]').first().click(); await sheetOver("colours"); await shut();
    await p.locator('[data-act="edit-reader"]').first().click(); await p.waitForTimeout(500);
    const b = await p.evaluate(() => { const e = document.querySelector('#sheet [data-act="save-reader"]'), g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(), q = e.getBoundingClientRect(); return Math.min(r.left - q.left, q.right - r.right); }); if (b < 4) bad.push("«Сохранить»: " + b.toFixed(1) + " px to the edge"); await shut();
    await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(300); await p.click('[data-act="audit"]'); await p.waitForTimeout(500); await sheetOver("journal");
    check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
