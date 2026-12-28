// 28.12, 320 px, Russian: «Кто свободен» broke the clock in two («10:0 / 0»); in «Сотрудники» a double surname ran over «Агент продаж».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.staff[1].name = "Нурлана Исмайлова-Гаджиева";
  const s = await L.open(L.OWNER, { db, lang: "ru", viewport: { width: 320, height: 568 }, clock: L.bakuToday() + "T06:00:00Z" }), bad = [];
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.locator('[data-act="free"]').first().click(); await p.waitForTimeout(600);
    const c = await p.evaluate(() => { const g = document.createRange(), e = document.querySelector("#sheet h2 .num"); g.selectNodeContents(e); return [e.textContent, new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size, document.getElementById("sheet").scrollWidth - document.getElementById("sheet").clientWidth]; });
    check(c[0] === "10:00", "the clock: " + c[0]); if (c[1] !== 1) bad.push("the clock stands on " + c[1] + " lines"); if (c[2] > 1) bad.push("the window is too wide: " + c[2]);
    await p.keyboard.press("Escape"); await p.waitForTimeout(500);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(400);
    const o = await p.evaluate(() => [...document.querySelectorAll("#main .visit")].map((v) => { const k = [...v.children].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = [...g.getClientRects()]; return [Math.min(...q.map((r) => r.left)), Math.max(...q.map((r) => r.right))]; }); return [v.textContent, Math.round(k[0][1] - k[1][0]), Math.round(k[k.length - 1][1])]; }));
    check(o.some((x) => /Исмайлова/.test(x[0])), "the staff are listed"); o.forEach((x) => { if (x[1] > 0) bad.push(x[0] + ": the name runs " + x[1] + " px over the role"); if (x[2] > 320) bad.push(x[0] + ": past the edge"); });
    check(!s.errors.length, s.errors.join("; ")); check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
