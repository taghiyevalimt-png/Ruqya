// 29.11 (bug hunt after «Не работают эти вещи»): the test server now refuses what the live database refuses (its check
// constraints, read from pg_constraint on 29.11), so a save the real server would refuse fails in the tests too.
// And the one save the app did not check before sending: a product sale over 1000 pieces or 1 000 000 ₼ in one line
// (the server refused the whole sale) — now the window says so and nothing is sent.
const { open, check, OWNER, seed, uuid, R1 } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString(); db.app_settings = [];
  db.products = [{ id: uuid(), name: "Bahalı məhsul", price: 600000, archived: false, sort: 1, created_at: now }, { id: uuid(), name: "Bal", price: 20, archived: false, sort: 2, created_at: now }];
  const s = await open(OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 1. the test server keeps the live rules
    const tries = await p.evaluate(async () => { const tok = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /auth-token/.test(k)))).access_token;
      const go = (t, body, m) => fetch("https://ldkhdeehrrajvgrtieal.supabase.co/rest/v1/" + t, { method: m || "POST", headers: { apikey: "x", Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.status);
      return { time: await go("appts", { reader_id: "x", date: "2026-12-01", time: "25:00", name: "a" }), status: await go("appts", { reader_id: "x", date: "2026-12-01", time: "10:00", name: "a", status: "gone" }),
        qty: await go("product_sales", { date: "2026-12-01", amount: 5, qty: 1001 }), setting: await go("app_settings?on_conflict=id", { id: "other", value: {} }), reg: await go("registrations", { phone: "12" }),
        ok: await go("app_settings?on_conflict=id", { id: "reg_hide", value: { ids: [] } }) }; });
    check(tries.time === 400 && tries.status === 400 && tries.qty === 400 && tries.setting === 400 && tries.reg === 400 && tries.ok === 201, "the test server refuses what the live database refuses: " + JSON.stringify(tries));
    // 2. a sale over the limit: said in the window, nothing sent
    await p.click('#tabs [data-tab="cash"]'); await p.click('[data-act="new-prod"]'); await p.waitForTimeout(600);
    await p.click(".pbtn >> nth=0"); await p.click(".pbtn >> nth=0"); await p.waitForTimeout(200);   // 2 × 600 000 ₼
    s.ctl.log.length = 0;
    await p.click('[data-act="sell-save"]'); await p.waitForTimeout(700);
    const err = await p.evaluate(() => { const e = document.getElementById("sl-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/1000|1 000 000/.test(err), "the window says the line is too big: " + err);
    check(!s.ctl.log.some((x) => /^POST \/rest\/v1\/product_sales/.test(x)), "nothing is sent to the server: " + s.ctl.log.join(" | "));
    check(!s.db.product_sales.length, "no sale is stored");
    // the same window, one piece: saved
    await p.click(".pminus >> nth=0"); await p.click('[data-act="sell-save"]'); await p.waitForTimeout(800);
    check(s.db.product_sales.length === 1 && +s.db.product_sales[0].amount === 600000, "one piece (600 000 ₼) is saved: " + JSON.stringify(s.db.product_sales.map((x) => x.amount)));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
