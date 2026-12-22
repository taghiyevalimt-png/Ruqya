// 22.12 (server log 21.12, 14:14 UTC: «invalid input syntax for type date: ""»): on a slow start (saved copy on the screen, the full
// load takes longer than 4 s) the check «what changed while the live line was coming up» ran before the load had ended: it asked
// for bookings «from ""», was refused and was not repeated — a booking written meanwhile came 2–3 minutes later.
const { open, check, AGENT } = require("../lib");
module.exports = async () => {
  const s = await open(AGENT, { rt: true });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(7000);
    let hold = true, after = 0; const bad = [];
    await p.route(/\/rest\/v1\/appts/, async (r) => {
      const u = r.request().url(); if (/date=gte\.(&|$)/.test(u)) bad.push(u);
      if (!hold && r.request().method() === "HEAD") after++;
      while (hold && /order=/.test(u)) await new Promise((x) => setTimeout(x, 100));
      return r.fallback().catch(() => {});
    });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(7500);
    check(!bad.length, "no request with an empty date: " + bad.join(" "));
    hold = false; await p.waitForTimeout(4000);
    check(after > 0, "the check runs once the slow load has ended");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
