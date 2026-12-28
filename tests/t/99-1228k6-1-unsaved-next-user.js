// 28.12: one phone, two employees. The first one's save got no answer; he signed out before the app gave up on it. The colleague who
// signed in next was told «Əlaqə bərpa olundu. Yadda saxlanmayan son dəyişikliyi yoxlayın…» about a change that was not his. The
// person who made the change is still told so.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const other of [true, false]) {
    const db = L.seed(); Object.assign(db.appts[0], { date: L.bakuToday(), time: "23:00", duration: 60, status: "wait", confirmed: false });
    const s = await L.open(L.OWNER, { db, clock: L.bakuToday() + "T06:00:00Z" });
    try {
      const p = s.page, tag = other ? "the colleague: " : "the same person: "; p.setDefaultTimeout(20000);
      await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      let gate; const wait = new Promise((r) => { gate = r; });
      await s.context.route(/rest\/v1\/appts\?/, async (r) => { if (r.request().method() !== "PATCH") return r.fallback(); await wait; return r.abort("connectionreset"); });
      const id = s.db.appts[0].id;
      await p.click('#cal [data-act="view-appt"][data-id="' + id + '"]'); await p.click('#sheet [data-act="conf"]'); await p.waitForTimeout(400);
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500);
      await p.evaluate(() => { window.__seen = []; new MutationObserver(() => { const t = document.body.innerText; if (/Əlaqə bərpa olundu/.test(t)) window.__seen.push("restored"); }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
      if (other) {
        await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.click('[data-act="logout"]'); await p.locator("#l-mail").waitFor();
        gate(); await p.waitForTimeout(700);
        await p.fill("#l-mail", "agent@x.az"); await p.fill("#l-pass", "test-only"); await p.click('[data-act="login"]');
        await p.locator("#tabs:not([hidden])").waitFor();
      } else gate();
      await p.waitForTimeout(13000);
      const n = await p.evaluate(() => window.__seen.length);
      check(other ? n === 0 : n > 0, tag + (other ? "is not told about somebody else's unsaved change" : "is told that the line is back") + ": " + n);
      check(!s.errors.length, tag + "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
