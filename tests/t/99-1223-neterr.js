// 23.12 (live journal 19.12 «ruqya_my_contacts: TypeError: Failed to fetch», 22.12 «…AbortError: signal is aborted without reason»):
// a slow or cut line was sent to the admin's journal as a fault of the app. A real refusal of the server still is.
const { open, check, AGENT } = require("../lib");
const run = async (answer) => {
  const s = await open(AGENT); const sent = [];
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    await p.route(/\/rest\/v1\/app_errors/, (r) => { if (r.request().method() === "POST") sent.push(r.request().postData()); return r.fallback(); });
    await p.route(/\/rpc\/ruqya_my_contacts/, answer);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(6000);
    return { sent: sent.join(" "), log: await p.evaluate(() => localStorage.getItem("ruqya.errlog") || "") };
  } finally { await s.close(); }
};
module.exports = async () => {
  let r = await run((x) => x.abort("connectionreset"));
  check(!/my_contacts/.test(r.sent + r.log), "a cut line is no fault: " + r.sent + r.log);
  r = await run((x) => x.fulfill({ status: 400, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"code":"22P02","message":"invalid input"}' }));
  check(/my_contacts/.test(r.sent + r.log), "a refusal of the server is still reported: " + r.sent + r.log);
  const re = eval(require("fs").readFileSync(require("path").join(__dirname, "../../index.html"), "utf8").match(/var NETERR=(\/.*\/i);/)[1]);
  for (const m of ["AbortError: signal is aborted without reason", "TypeError: Failed to fetch", "Failed to fetch", "AbortError: Fetch is aborted"]) check(re.test(m), m);
  for (const m of ["TypeError: Cannot read properties of undefined", "Failed to fetch dynamically imported module"]) check(!re.test(m), "still a fault: " + m);
};
