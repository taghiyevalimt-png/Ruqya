// «Kim kimin seansını dəyişə bilər»: the save did not reach the server (or was refused). The message said so, but the list in the open window
// went on showing «1 nəfərin seansları» — the admin saw a right as given that nobody has (and one taken away as taken, though it still works).
const { open, check, OWNER, AGENT, SPEC, seed } = require("../lib");
module.exports = async () => {
  for (const how of ["net", "refused"]) {
    const db = seed(); db.app_settings = [{ id: "edit_grants", value: { g: { [SPEC]: [AGENT] } }, updated_at: new Date().toISOString() }];
    const s = await open(OWNER, { db });
    try {
      const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.route(/\/rest\/v1\/app_settings/, (r) => r.request().method() !== "POST" ? r.fallback() : how === "net" ? r.abort("connectionreset") :
        r.fulfill({ status: 403, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: JSON.stringify({ code: "42501", message: "x" }) }));
      await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.click('#main [data-act="grants"]'); await p.waitForTimeout(600);
      const row = (k) => '#sheet [data-act="grant-ed"][data-id="' + k + '"]', say = async (k) => (await p.textContent(row(k))).replace(/\s+/g, " ");
      await p.click(row(AGENT)); await p.waitForTimeout(500); await p.check('#sheet input[data-k="' + SPEC + '"]'); await p.click('#sheet [data-act="grant-save"]'); await p.waitForTimeout(1500);
      check(/yalnız özününkü/.test(await say(AGENT)), how + ": a right not saved is not shown as given: " + await say(AGENT));
      await p.click(row(SPEC)); await p.waitForTimeout(500); await p.uncheck('#sheet input[data-k="' + AGENT + '"]'); await p.click('#sheet [data-act="grant-save"]'); await p.waitForTimeout(1500);
      check(/1 nəfər/.test(await say(SPEC)), how + ": a right that stands is not shown as taken away: " + await say(SPEC));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
