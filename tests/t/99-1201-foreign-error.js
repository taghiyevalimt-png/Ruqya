// 01.12 (bug hunt; live: an iPhone sent «Script error.» at 12:18 Baku, nothing else): an error of a script that is not
// the app's (a Safari extension, a translator, an in-app browser — the browser hides it as «Script error.» with no file)
// put the red «Xəta baş verdi. Səhifəni yeniləyin…» in front of the staff for nothing. Now such an error is kept in the
// error list quietly (the admin still sees it); an error of the app itself still shows the message.
const { open, check, OWNER } = require("../lib");
const MSG = "Xəta baş verdi";
const banner = (p) => p.evaluate(() => { const n = document.querySelector("#main .note.warnbox"); return n ? n.textContent : ""; });
const log = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ruqya.errlog") || "[]").map((x) => x.m));

module.exports = async () => {
  const s = await open(OWNER);
  try {
    const p = s.page;
    await p.waitForSelector("#cal >> text=Test Pasiyent", { timeout: 15000 });
    await p.waitForTimeout(1500);
    // the browser's hidden cross-origin error
    await p.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "Script error.", filename: "", lineno: 0, colno: 0 })));
    // an error from another site's script (an extension)
    await p.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "TypeError: x is undefined", filename: "safari-web-extension://abc/content.js", lineno: 3, error: new TypeError("x is undefined") })));
    await p.waitForTimeout(400);
    check((await banner(p)).indexOf(MSG) < 0, "a foreign script's error shows no alarm: " + (await banner(p)));
    const l1 = await log(p);
    check(l1.indexOf("Script error.") >= 0, "but it is kept in the error list: " + JSON.stringify(l1));
    // 03.12: and it is not sent to the admins' journal of all phones (app_errors)
    await p.waitForTimeout(4000);
    check(!(s.db.app_errors || []).some((x) => /Script error|x is undefined/.test(x.m)), "a foreign error is not sent to app_errors: " + JSON.stringify(s.db.app_errors || []));
    // the app's own error still shows the message
    await p.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "boom", filename: location.href, lineno: 5000, error: new Error("boom") })));
    await p.waitForTimeout(400);
    check((await banner(p)).indexOf(MSG) >= 0, "an error of the app itself still shows the message: " + (await banner(p)));
    await p.waitForTimeout(4000);
    check((s.db.app_errors || []).some((x) => x.m === "boom"), "and the app's own error is sent: " + JSON.stringify(s.db.app_errors || []));
  } finally { await s.close(); }
};
