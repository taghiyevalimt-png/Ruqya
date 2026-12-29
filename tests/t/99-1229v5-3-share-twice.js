// iPhone: a second tap on «Faylı yüklə» while the share window is opening — Safari refuses the second call
// (InvalidStateError) and the app said «Faylı saxlamaq olmadı» though the first window was open and the file fine.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const init = () => { let busy = 0; window.__n = 0; navigator.canShare = () => true; navigator.share = () => { window.__n++; if (busy) return Promise.reject(new DOMException("share in progress", "InvalidStateError")); busy = 1; return new Promise((r) => setTimeout(() => { busy = 0; r(); }, 3000)); }; };
  const s = await L.open(L.OWNER, { db: L.seed(), init: [init, null], userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1" });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click('[data-act="xls"]'); const b = p.locator('#sheet [data-act="file-share"]'); await b.waitFor();
    await b.click(); await p.waitForTimeout(250); await b.click(); await p.waitForTimeout(400);
    const t = await p.evaluate(() => document.body.innerText);
    check(!/saxlamaq olmadı/.test(t), "no false «Faylı saxlamaq olmadı» (share calls: " + await p.evaluate(() => window.__n) + ")");
  } finally { await s.close(); }
};
