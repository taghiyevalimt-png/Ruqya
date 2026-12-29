// 29.12: signing in with no connection said «Daxil olmaq alınmadı. Bir az sonra yenidən cəhd edin.» — the text «İnterneti yoxlayın» stood in
// a branch that never ran (the library answers with status 0, it does not reject). A fault of the server keeps the general text.
const { open, check, seed } = require("../lib");
module.exports = async () => {
  const s = await open(null, { db: seed() });
  try {
    const p = s.page, go = async (code) => {
      await p.unroute("**/auth/v1/token*").catch(() => {});
      await p.route("**/auth/v1/token*", (r) => r.request().method() === "OPTIONS" ? r.fallback() : code ? r.fulfill({ status: code, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: '{"code":' + code + ',"msg":"Invalid login credentials"}' }) : r.abort("internetdisconnected"));
      await p.fill("#l-mail", "agent@ruqya.az"); await p.fill("#l-pass", "x"); await p.click('[data-act="login"]'); await p.waitForTimeout(1500); return p.textContent("#l-err"); };
    await p.waitForSelector("#l-mail", { timeout: 15000 });
    let t = await go(0); check(/İnterneti yoxlayın/.test(t), "no connection: " + t);
    t = await go(400); check(/şifrə səhvdir/.test(t), "wrong password: " + t);
    t = await go(429); check(/Çox cəhd/.test(t), "too many attempts: " + t);
    t = await go(500); check(/alınmadı/.test(t), "a fault of the server: " + t);
  } finally { await s.close(); }
};
