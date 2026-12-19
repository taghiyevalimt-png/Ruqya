// 18.12 (round 4, robustness and security):
// 1) a window (sheet) whose drawing fails opens with a message and «Bağla», is logged, and is not drawn again (and failing
//    again) at every data change; before, the app thought a window was open while none was shown, every later change
//    threw inside the load, and other windows (the next booking) still opened but the failed one kept re-failing;
// 2) markup in the newer places (all-phones error list, service name, reader name with quotes, a «javascript:» phone)
//    is text, never markup or a link (CSP off, so the escaping itself is tested).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(0), now = new Date().toISOString();
  const X = `"><img src=x onerror="window.__xss=1">`;
  db.readers[1].name = "BOOMX";   // the reminder text (WhatsApp «Təsdiq») of a booking with this specialist names him
  db.readers[0].name = `Ə"li' <b>bold</b>`;
  const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: t, duration: 30, price: 130, share: 0, status: "wait", note: X, settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now }, o));
  mk({ time: "20:00", name: "Boomlu", phone: "050 111 22 44", reader_id: L.R2 });
  mk({ time: "20:30", name: "Normal", phone: "javascript:window.__xss=4", service: X });
  db.app_errors = [{ id: 1, at: now, uid: L.AGENT, v: X, m: X, s: X, tab: "day", ua: X }];
  const s = await L.open(L.OWNER, { db, rt: true, bypassCSP: true, clock: t + "T09:00:00Z" });   // 19.12: the clock follows the seed's today (a fixed date failed on the next day)
  try {
    const p = s.page; p.setDefaultTimeout(5000);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('[data-act="view"][data-id="grid"]').catch(() => {}); await p.waitForTimeout(300);
    // a fault while drawing the window: encodeURIComponent of the reminder that names «BOOMX» throws
    await p.evaluate(() => { const e = window.encodeURIComponent; window.encodeURIComponent = function (x) { if (window.__boom && /BOOMX/.test(String(x))) throw new Error("boom-sheet"); return e.apply(this, arguments); }; window.__boom = 1; });
    await p.click('#cal .ev:has-text("Boomlu")'); await p.waitForTimeout(500);
    const st = await p.evaluate(() => ({ ov: !document.getElementById("overlay").hidden, txt: (document.getElementById("sheet").innerText || "").slice(0, 120), close: !!document.querySelector('#sheet [data-act="close"]') }));
    check(st.ov && /Ekranı göstərmək olmadı/.test(st.txt) && st.close, "1) a window that fails to draw opens with a message and «Bağla»: " + JSON.stringify(st));
    s.errors.length = 0;
    const n0 = await p.evaluate(() => JSON.parse(localStorage.getItem("ruqya.errlog") || "[]").filter((x) => /boom-sheet/.test(x.m)).length);
    check(n0 === 1, "1) the failure is in the error list once: " + n0);
    // a data change while it is open: not drawn again (old: threw inside the live update / load every time)
    s.ctl.rt("UPDATE", "appts", Object.assign({}, db.appts.find((a) => a.name === "Normal"), { note: "x", updated_at: new Date().toISOString() }));
    await p.waitForTimeout(1200);
    const n1 = await p.evaluate(() => JSON.parse(localStorage.getItem("ruqya.errlog") || "[]").filter((x) => /boom-sheet/.test(x.m)).length);
    check(n1 === 1 && !s.errors.length, "1) a data change does not fail again: " + n1 + " " + s.errors.join(" | "));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    check(await p.evaluate(() => document.getElementById("overlay").hidden), "1) «Bağla» closes it");
    await p.evaluate(() => { window.__boom = 0; });
    await p.click('#cal .ev:has-text("Normal")'); await p.waitForTimeout(500);
    const ok = await p.evaluate(() => ({ ov: !document.getElementById("overlay").hidden, txt: document.getElementById("sheet").innerText, hrefs: [...document.querySelectorAll("#sheet a[href]")].map((a) => a.getAttribute("href")) }));
    check(ok.ov && /Normal/.test(ok.txt), "1) the next window opens normally");
    check(!ok.hrefs.some((h) => /^\s*javascript:/i.test(h)), "2) a «javascript:» phone is never a link: " + ok.hrefs.join(" "));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // 2) all-phones error list (admin)
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
    await p.click('#top [data-act="set-sec"][data-id="acc"]'); await p.waitForTimeout(300);
    await p.click('#main [data-act="errs-all"]'); await p.waitForTimeout(800);
    const shown = await p.evaluate(() => (document.querySelector("#main .errs-all") || {}).innerText || "");
    check(/onerror/.test(shown), "2) the all-phones error list shows the text: " + shown.slice(0, 80));
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
    const r = await p.evaluate(() => ({ xss: window.__xss, imgs: document.querySelectorAll('img[src="x"]').length, b: [...document.querySelectorAll("b")].filter((x) => x.textContent === "bold").length }));
    check(r.xss === undefined && !r.imgs && !r.b, "2) no injected markup became an element: " + JSON.stringify(r));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
