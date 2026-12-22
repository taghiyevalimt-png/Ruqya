// 22.12: Qeydiyyat — «Əlavə et» with no answer from the server: the row was taken back and the typed number was gone.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { db: L.seed() });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor(); await p.waitForTimeout(500);
    const add = async (n) => { await p.fill("#reg-phone", n); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(700); };
    s.ctl.failWrite = "net"; await add("050 123 45 67");
    check(!s.db.registrations.length, "not on the server");
    check((await p.inputValue("#reg-phone")).replace(/\D/g, "") === "0501234567", "the number is back in the field: «" + await p.inputValue("#reg-phone") + "»");
    await p.click('[data-act="reg-add"]'); await p.waitForTimeout(700);
    check(s.db.registrations.length === 1 && await p.inputValue("#reg-phone") === "", "a second tap saves it and empties the field");
    // another tab opened before the failure came: the number waits in the field
    let hold; const wait = new Promise((r) => (hold = r)); let once = 1;
    await s.context.route("**/rest/v1/registrations*", async (r) => { if (r.request().method() === "POST" && once) { once = 0; await wait; return r.abort("connectionreset"); } return r.fallback(); });
    await add("050 765 43 21"); await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); hold(); await p.waitForTimeout(600);
    await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(500);
    check((await p.inputValue("#reg-phone")).replace(/\D/g, "") === "0507654321", "kept while another tab was open: «" + await p.inputValue("#reg-phone") + "»");
    // refused by a busy server (500) while another tab is open: kept, and said
    let hold2; const wait2 = new Promise((r) => (hold2 = r)); let once2 = 1; await p.click('[data-act="reg-add"]'); await p.waitForTimeout(600);
    await s.context.route("**/rest/v1/registrations*", async (r) => { if (r.request().method() === "POST" && once2) { once2 = 0; await wait2; return r.fulfill({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"code":"XX000","message":"busy"}' }); } return r.fallback(); });
    await add("050 765 43 22"); await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); hold2(); await p.waitForTimeout(600);
    check(/Yadda saxlanmadı/.test(await p.evaluate(() => document.body.innerText)), "the refusal is said on another tab");
    await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(500);
    check((await p.inputValue("#reg-phone")).replace(/\D/g, "") === "0507654322", "kept after a refusal: «" + await p.inputValue("#reg-phone") + "»");
    check(!s.errors.length, s.errors.join());
  } finally { await s.close(); }
};
