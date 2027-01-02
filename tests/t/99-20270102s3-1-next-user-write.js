// 02.01.2027 (round 10, helper 3): one phone, two employees, a weak line. The first one saved a booking (or deleted one) and signed out before the answer;
// the second signed in. He saw «Qəbullar yüklənir…» for as long as that answer did not come (up to 40 s), then was told «Bu saat artıq tutulub» / «yadda
// saxlanmadı» of a change that was not his; the deletion was lost. And an answer «the sign-in ran out» at the sign-in screen wiped the typed e-mail and password.
const L = require("../lib");
module.exports = async () => {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); }, H = { "access-control-allow-origin": "*", "content-type": "application/json" };
  for (const how of ["net", "dup", "gate", "delete"]) {
    const db = L.seed(), a = db.appts[0]; Object.assign(a, { date: "2027-01-20", time: "15:00", duration: 60, reader_id: L.R1 });
    const s = await L.open(L.AGENT, { db, clock: "2027-01-20T06:00:00Z" }), p = s.page; p.setDefaultTimeout(20000);
    try {
      await p.locator("#tabs:not([hidden])").waitFor(); await p.locator('#cal [data-act="view-appt"]').waitFor(); await p.waitForTimeout(800);
      let gate, n = 0; const wait = new Promise((r) => { gate = r; });
      await s.context.route(/rest\/v1\/appts\?/, async (r) => { if (!/POST|DELETE/.test(r.request().method()) || n++) return r.fallback(); await wait;
        return how === "dup" ? r.fulfill({ status: 409, headers: H, body: '{"code":"23505","message":"Bu saat artiq tutulub"}' }) : how === "gate" ? r.fulfill({ status: 401, headers: H, body: '{"code":"PGRST301","message":"JWT expired"}' }) : r.abort("connectionreset"); });
      const sent = async () => { for (let i = 0; i < 60 && !n; i++) await p.waitForTimeout(100); ok(n > 0, how + ": (the change is on its way)"); };
      const out = async () => { await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.click('[data-act="logout"]'); await p.locator("#l-mail").waitFor(); };
      const login = async (m) => { await p.fill("#l-mail", m); await p.fill("#l-pass", "test-only"); await p.click('[data-act="login"]'); await p.locator("#tabs:not([hidden])").waitFor(); await p.click('#tabs [data-tab="day"]'); };
      const said = () => p.evaluate(() => [...document.querySelectorAll("#main .note, #toast.on")].map((x) => x.textContent).join(" | ")), box = () => p.locator("#main .draftbox").count();
      if (how === "delete") { await p.click('#cal [data-act="view-appt"]'); await p.waitForTimeout(700); const d = p.locator('#sheet [data-act="del-appt"]'); await d.click(); await p.waitForTimeout(700); if (await d.count()) await d.click(); await p.waitForTimeout(300); await out(); await sent(); }
      else {
        await p.click("#fab"); await p.locator("#f-name").waitFor(); await p.waitForTimeout(700); await p.selectOption("#f-reader", L.R1); await p.fill("#f-date", "2027-01-20"); await p.fill("#f-time", "18:00");
        await p.fill("#f-name", "Birinci Pasiyent"); await p.fill("#f-phone", "050 234 56 78");
        await p.evaluate(() => ["f-service", "f-place"].forEach((k) => { if (!document.querySelector('input[name="' + k + '"]:checked')) document.querySelector('input[name="' + k + '"]').click(); }));
        await p.click('#sheet [data-act="save-appt"]'); await sent(); await p.waitForTimeout(600); await out();
      }
      if (how === "gate") { await p.fill("#l-mail", "own@x.az"); await p.fill("#l-pass", "test-only"); gate(); await p.waitForTimeout(1500);
        ok(await p.inputValue("#l-mail") === "own@x.az" && await p.inputValue("#l-pass") === "test-only", "gate: what is typed at the sign-in stays: «" + await p.inputValue("#l-mail") + "»"); await login("agent@x.az"); await p.waitForTimeout(1500); ok(await box() === 1, "gate: the first one finds his booking"); }
      else {
        await login("own@x.az"); let seen = false; for (let i = 0; i < 60 && !seen; i++) { await p.waitForTimeout(100); seen = await p.locator('#cal [data-act="view-appt"]').count() > 0; }
        ok(seen, how + ": the second one sees the bookings while the first one's change has no answer: " + await said());
        gate(); await p.waitForTimeout(1200); ok(await said() === "", how + ": he is told nothing of a change that is not his: " + await said());
        await out(); await login("agent@x.az"); await p.waitForTimeout(2000);
        if (how === "delete") ok(!db.appts.length && n > 1, "the deletion goes when the one who deleted is back: " + db.appts.length + " " + n); else ok(await box() === 1, how + ": his booking is offered to the first one: " + await box());
      }
      ok(!s.errors.length, how + ": page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
  L.check(!bad.length, bad.join(" || "));
};
