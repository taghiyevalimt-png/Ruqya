// 02.01.2027: an admin wipes a patient, the answer is lost (or another admin did it a moment before): the second press was answered by
// the database with «Pasiyent yoxdur» and the app said «Yadda saxlanmadı. Yenidən cəhd edin» — at every press, over a card that still
// showed the name and the number. Also: an error text cut in the middle of an emoji is refused by the database (22P02) together with the
// whole batch — no error of that phone reached the admins.
const { open, check, OWNER } = require("../lib");
module.exports = async () => {
  const s = await open(OWNER);
  try {
    const p = s.page;
    await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.waitForTimeout(800);
    await p.click('#tabs [data-tab="patients"]'); await p.click("#plist >> text=Test Pasiyent"); await p.waitForSelector(".pvisit");
    s.ctl.failRpc = { ruqya_anonymize: { status: 400, body: { code: "22023", details: null, hint: null, message: "Pasiyent yoxdur" } } };
    await p.click('[data-act="anon"]'); await p.waitForTimeout(700);
    Object.assign(s.db.appts[0], { name: "Anonim", phone: "", note: "", updated_at: new Date().toISOString() });   // the server has done it
    await p.click('[data-act="anon"]'); await p.waitForTimeout(1500);
    const txt = await p.evaluate(() => document.body.innerText);
    check(!/Yenidən cəhd edin/.test(txt), "not «try again»");
    check(/artıq siyahıda yoxdur/.test(txt), "said what it is: " + txt.slice(0, 200));
    check(await p.locator("#overlay").isHidden(), "the card with the name is closed");
    check(!/Test Pasiyent/.test(txt), "the name is not on the screen any more");
    // the error list
    const bodies = []; p.on("request", (r) => { if (r.method() === "POST" && /app_errors/.test(r.url())) bodies.push(r.postData()); });
    await p.evaluate(() => { const c = String.fromCharCode, t = new Date().toISOString(); localStorage.setItem("ruqya.errlog", JSON.stringify([
      { t, v: "1", m: "one", s: "", tab: "day" }, { t, v: "1", m: "x".repeat(399) + c(0xd83d, 0xde00), s: "a" + c(0) + "b" + c(0xde00), tab: "day" }, { t, v: "1", m: "ok " + c(0xd83d, 0xde00), s: "", tab: "day" }])); });
    await p.evaluate(() => { window.dispatchEvent(new ErrorEvent("error", { message: "last", filename: location.origin + "/x.js", error: new Error("last") })); });
    for (let i = 0; i < 40 && !bodies.length; i++) await p.waitForTimeout(250);
    check(bodies.length, "the errors are sent");
    const half = /(^|[^\\])(\\\\)*\\u(d[89a-f][0-9a-f]{2}|0000)/;   // JSON.stringify writes half of a pair (and a NUL) as \uXXXX
    check(!half.test(bodies[0]), "no half emoji, no NUL goes to the server");
    const b = JSON.parse(bodies[0]); check(b.length === 4 && b.some((x) => x.m === "ok \u{1F600}"), "a whole emoji stays, all errors go: " + b.length);
  } finally { await s.close(); }
};
