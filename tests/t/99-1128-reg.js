// Owner 28.11: «Qeydiyyat» — a sixth bottom button. After each successful registration in the Raqiherb marketplace the
// employee taps it and writes ONLY the client's mobile number; everybody sees it in the list at once.
const { open, check, OWNER, AGENT, SPEC, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), now = Date.now();
  db.registrations = [{ id: uuid(), phone: "055 222 33 44", created_by: OWNER, created_at: new Date(now - 3600e3).toISOString() }];
  const s = await open(AGENT, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    check(await p.locator('#tabs [data-tab="reg"]').isVisible(), "the Qeydiyyat button is there");
    await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor();
    check(/Qeydiyyat/.test(await p.textContent("#top")) && /Raqiherb/i.test(await p.textContent("#top")), "title «Qeydiyyat» · Raqiherb");
    check(/055 222 33 44/.test(await p.textContent("#main")) && /Admin/.test(await p.textContent("#main")), "the stored one is listed with who wrote it");
    const err = async () => (await p.locator("#reg-err").isVisible()) ? (await p.textContent("#reg-err")) : "";
    // only a mobile number is accepted
    for (const [v, re] of [["", /yazın/], ["abc", /rəqəm/], ["12345", /düzgün deyil/], ["012 444 55 66", /mobil nömrə deyil/]]) {
      await p.fill("#reg-phone", v); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(150);
      check(re.test(await err()), "«" + v + "» refused: " + await err());
    }
    check(s.db.registrations.length === 1, "nothing saved for wrong numbers");
    // formats → one form; Enter works too
    await p.fill("#reg-phone", "+994 (50) 123-45-67"); await p.press("#reg-phone", "Enter"); await p.waitForTimeout(500);
    let r = s.db.registrations.find((x) => /4567$/.test(x.phone.replace(/\D/g, "")));
    check(r && r.phone === "050 123 45 67" && r.created_by === AGENT, "saved as «050 123 45 67», as hers: " + JSON.stringify(r));
    check(Object.keys(r).filter((k) => !["id", "phone", "created_by", "created_at", "updated_at"].includes(k)).length === 0, "only the number is sent: " + Object.keys(r));
    check(await p.inputValue("#reg-phone") === "", "the field is empty again");
    const first = await p.$eval("#main .regrow .regph", (e) => e.textContent);
    check(first === "050 123 45 67", "at once on top of the list: " + first);
    check(/1/.test(await p.$eval(".regsum div:nth-child(2) b", (e) => e.textContent)), "«Sizin bugün» 1");
    await p.fill("#reg-phone", "501234567"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(200);
    check(/artıq qeydiyyatdadır: Nurlana/.test(await err()) && s.db.registrations.length === 2, "the same number again: «artıq qeydiyyatdadır: Nurlana, …»: " + await err());
    // the server refuses a number written meanwhile on another phone
    s.db.registrations.push({ id: uuid(), phone: "070 111 11 11", created_by: SPEC, created_at: new Date().toISOString() });
    await p.fill("#reg-phone", "0701111111"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(600);
    check(/başqa telefondan/.test(await err()) && await p.inputValue("#reg-phone") === "070 111 11 11", "a duplicate from another phone: said, the number stays typed: " + await err());
    // «Mənim»
    await p.click('[data-act="reg-who"][data-id="mine"]'); await p.waitForTimeout(150);
    check(await p.locator("#main .regrow").count() === 1, "Mənim: only hers");
    await p.click('[data-act="reg-who"][data-id="all"]'); await p.waitForTimeout(150);
    // delete: her own (with a question), not another's
    const own = p.locator("#main .regrow", { hasText: "050 123 45 67" }), other = p.locator("#main .regrow", { hasText: "055 222 33 44" });
    check(await other.locator('[data-act="reg-del"]').count() === 0, "another's entry has no ×");
    await own.locator('[data-act="reg-del"]').click(); await p.locator('[data-act="reg-del-go"]').waitFor();
    await p.click('[data-act="reg-del-go"]'); await p.waitForTimeout(500);
    check(!s.db.registrations.some((x) => /4567$/.test(x.phone.replace(/\D/g, ""))), "deleted on the server");
    check(!/050 123 45 67/.test(await p.textContent("#main")), "and from the list");
    // a failed save: taken back, the number stays in the field
    s.ctl.failReg = { status: 500, body: { code: "XX000", message: "boom" } };
    await p.fill("#reg-phone", "099 555 66 77"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(600);
    check(!/099 555 66 77/.test(await p.textContent("#main")) && await p.inputValue("#reg-phone") === "099 555 66 77", "refused by the server: not in the list, the number kept");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // a specialist writes too; a person without a role has no button
  const db2 = seed(); db2.staff.push({ id: "a0000000-0000-4000-8000-0000000000d1", name: "Gözləyən", role: null, want: null, created_at: new Date().toISOString(), hide_stats: false });
  const s2 = await open(SPEC, { db: db2 });
  try { const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    check(await p.locator('#tabs [data-tab="reg"]').isVisible() && await p.locator('#tabs [data-tab="msg"]').isVisible(), "a specialist has Qeydiyyat and Mesajlar");
  } finally { await s2.close(); }
  // Russian
  const s3 = await open(OWNER, { db: seed(), lang: "ru" });
  try { const p = s3.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor();
    check(/Регистрации/.test(await p.textContent("#top")) && /Добавить/.test(await p.textContent("#top")), "Russian: «Регистрации», «Добавить»");
    check(/Регистрации/.test(await p.textContent('#tabs [data-tab="reg"]')) && /Сообщения/.test(await p.textContent('#tabs [data-tab="msg"]')), "Russian tab names");
    check(!s3.errors.length, "no page errors (ru): " + s3.errors.join(" | "));
  } finally { await s3.close(); }
};
