// 17.12 (round 3, helper 8) — three small correctness risks:
// 1) phoneCore(): one number in every form gives one core, different numbers never merge. «99 412 34 56» (the real
//    mobile code 099) lost «994» as if it were the country code, «8 050 …» / «0 994 50 …» stayed apart from «050 …»,
//    Russia «8 912 …» / «+7 912 …» were two numbers, «050 … / 055 …» glued two numbers, «050  111 22 33» (two spaces)
//    gave «050» to call. Checked as a table on the script, plus search / duplicate warning / WhatsApp in the app.
// 2) the journal showed an all-day break as «00:00–23:59» (and «Başlayır 00:00 / Bitir 23:59») — now «Bütün gün».
// 3) A5-18: 42501 (no rights) was taken for «the table is not there» — the section went empty silently; now the user
//    is told and the error goes to app_errors. A failed load of the agent's older contacts is no empty list.
const fs = require("fs"), path = require("path");
const L = require("../lib");
const { check } = L;

function fnSrc(src, name) {   // the whole «function name(…){…}» by its braces (these functions have none in strings)
  const i = src.indexOf("function " + name + "(");
  if (i < 0) return "";
  let j = src.indexOf("{", i), n = 0;
  for (; j < src.length; j++) { if (src[j] === "{") n++; else if (src[j] === "}" && --n === 0) break; }
  return src.slice(i, j + 1);
}

module.exports = async () => {
  // ---- 1) the table
  const src = fs.readFileSync(process.env.INDEX || path.join(__dirname, "..", "..", "index.html"), "utf8");
  const code = ["qCore", "phoneParts", "phPcs", "firstPhone", "onePhone", "phoneCore", "waLink", "digits", "same7", "numReal", "noTail", "numMin"].map((f) => fnSrc(src, f)).join("\n") + "\n" + src.match(/^var CC_LEN=.*$/m)[0];
  const F = new Function(code + "; return {phoneCore: phoneCore, waLink: waLink, firstPhone: firstPhone, digits: digits};")();
  const groups = {
    "501112233": ["994 50 111 22 33", "+994501112233", "00994501112233", "0501112233", "501112233", "(050) 111-22-33", "+994 (050) 111 22 33",
      "8 050 111 22 33", "0 994 50 111 22 33", "050 111 22 33 / 055 765 43 21", "050  111 22 33", "+994-50-111-22-33"],
    "124401122": ["+994 12 440 11 22", "012 440 11 22", "(012) 4401122", "00994124401122", "994124401122"],
    "994123456": ["099 412 34 56", "99 412 34 56", "+994 99 412 34 56", "+994994123456", "0994123456", "00994 99 412 34 56"],
    "79123456789": ["+7 912 345 67 89", "8 912 345 67 89", "79123456789", "912 345 67 89", "007 912 345 67 89"],
    "557654321": ["055 765 43 21", "+994 55 765 43 21"],
  };
  const bad = [];
  for (const want of Object.keys(groups)) for (const v of groups[want]) { const c = F.phoneCore(v); if (c !== want) bad.push(JSON.stringify(v) + " → " + c + " (want " + want + ")"); }
  check(!bad.length, "1) one number, one core: " + bad.join("; "));
  check(new Set(Object.keys(groups)).size === 5 && F.phoneCore("4401122") !== "124401122" && F.phoneCore("") === "", "1) different numbers stay apart");
  const wa = { "501112233": "994501112233", "124401122": "994124401122", "994123456": "994994123456", "79123456789": "79123456789", "557654321": "994557654321" }, wbad = [];
  for (const want of Object.keys(groups)) for (const v of groups[want]) { const w = F.waLink(v, ""); if (w !== "https://wa.me/" + wa[want]) wbad.push(JSON.stringify(v) + " → " + w); }
  check(!wbad.length, "1) WhatsApp: one link per number: " + wbad.join("; "));
  check(F.waLink("4401122", "") === "" && F.waLink("+90 532 123 45 67", "") === "https://wa.me/905321234567", "1) a short number has no link, another country stays as typed");
  check(F.firstPhone("050  111 22 33").replace(/\D/g, "") === "0501112233" && F.firstPhone("050 123 45 67 / 055 765 43 21").replace(/\D/g, "") === "0501234567", "1) firstPhone: two spaces are no second number");
  // the patient key (pkey = ruqya_pkey in the database): the last 9 digits — the same on both sides for one number
  for (const want of Object.keys(groups)) { const ks = new Set(groups[want].filter((v) => !/\//.test(v)).map((v) => F.digits(v))); check(ks.size === 1, "1) pkey digits are one per number (" + want + "): " + [...ks].join(", ")); }

  // ---- in the app: search, the duplicate warning, the journal
  const past = new Date(Date.now() - 5 * 864e5).toISOString(), db = L.seed();
  const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: L.bakuToday(2), time: "10:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: past, updated_at: past }, o));
  mk({ name: "Doqquz", phone: "+994 99 412 34 56" });
  mk({ name: "Rus Pasiyent", phone: "8 912 345 67 89", time: "12:00" });
  mk({ name: "İkiNömrə", phone: "050 123 45 67 / 055 765 43 21", time: "14:00" });
  const bid = L.uuid();
  db.audit_log = [
    { id: 11, at: new Date(Date.now() - 60000).toISOString(), uid: L.OWNER, tbl: "breaks", op: "INSERT", row_id: bid, old: null, new: { id: bid, title: "Bayram", start_time: "00:00", end_time: "23:59", reader_id: null, date_from: L.bakuToday(3), date_to: L.bakuToday(3) } },
    { id: 12, at: new Date(Date.now() - 30000).toISOString(), uid: L.OWNER, tbl: "breaks", op: "UPDATE", row_id: bid, old: { id: bid, title: "Nahar", start_time: "13:00", end_time: "14:00", reader_id: null }, new: { id: bid, title: "Nahar", start_time: "00:00", end_time: "23:59", reader_id: null } }];
  const s = await L.open(L.OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(800);
    const find = async (q) => { await p.fill("#q", q); await p.waitForTimeout(450); return p.$$eval("#plist b", (b) => b.map((x) => x.textContent).join(", ")); };
    let n = await find("+7 912 345"); check(/Rus Pasiyent/.test(n), "1) «+7 912 345» finds «8 912 345 67 89»: " + n);
    n = await find("055 765"); check(/İkiNömrə/.test(n), "1) the second number of the field is found: " + n);
    n = await find("99 412 34 56"); check(/Doqquz/.test(n) && !/Rus/.test(n), "1) «99 412 34 56» finds «+994 99 412 34 56»: " + n);
    await p.fill("#q", ""); await p.waitForTimeout(300);
    // the same number typed in another form is a duplicate
    await p.click('#tabs [data-tab="day"]'); await L.goDay(p, L.bakuToday(4)); await p.waitForTimeout(200);
    await p.click("#fab"); await p.locator("#f-reader").waitFor();
    await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Doqquz"); await p.fill("#f-phone", "99 412 34 56"); await p.fill("#f-time", "11:00");
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(700);
    const e1 = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(/artıq qəbul var/.test(e1), "1) «99 412 34 56» is the same number as «+994 99 412 34 56»: " + (e1 || "saved without a warning"));
    await p.click('#sheet [data-act="close"]').catch(() => {}); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
    // 2) the journal
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
    await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor({ timeout: 5000 }); await p.waitForTimeout(400);
    const j = await p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" || "));
    check(/Bayram[^|]*Bütün gün/.test(j) && /13:00–14:00[^|]*Bütün gün/.test(j) && !/23:59/.test(j), "2) an all-day break reads «Bütün gün» in the journal: " + j.slice(0, 400));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(200);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // ---- 3) 42501 on a section, a failed load of the agent's contacts
  const db3 = L.seed();
  db3.appts.push({ id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-3), time: "10:00", duration: 60, name: "Köhnə Pasiyent", phone: "050 333 44 55", price: 0, share: 0, status: "paid", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: past, updated_at: past });
  const s3 = await L.open(L.AGENT, { db: db3, viewport: { width: 390, height: 844 }, failRpc: { ruqya_my_contacts: 99 } });
  try {
    const p = s3.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    await s3.context.route(/\/rest\/v1\/breaks(\?|$)/, (r) => r.request().method() === "GET" ? r.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "42501", message: "permission denied for table breaks" }) }) : r.fallback());
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const t = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
    check(/Bu bölməyə icazə yoxdur/.test(t), "3) 42501 is told to the user, not a silently empty section");
    await p.waitForTimeout(3800);
    const logged = (s3.db.app_errors || []).map((x) => x.m).join(" | ");
    check(/42501/.test(logged) && /breaks/.test(logged), "3) 42501 goes to app_errors: " + (logged || "nothing"));
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
    const btn = p.locator('[data-act="contacts-all"]');
    check(await btn.count() > 0, "3) the contacts button is there");
    await btn.click(); await p.waitForTimeout(500);
    const t2 = (await p.textContent("#main")).replace(/\s+/g, " ") + " " + (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
    check(/Köhnə pasiyentlərin nömrələrini yükləmək olmadı/.test(t2) && !/kontaktlara əlavə ediləcək/.test(t2), "3) a failed load of the older contacts is said, not offered as the whole list: " + (t2.match(/.{60}kontaktlara əlavə ediləcək.{20}/) || [t2.slice(0, 200)])[0]);
    await p.waitForTimeout(3500);
    check((s3.db.app_errors || []).some((x) => /ruqya_my_contacts/.test(x.m)), "3) the failed contacts load goes to app_errors: " + (s3.db.app_errors || []).map((x) => x.m).join(" | "));
    check(!s3.errors.length, "no page errors: " + s3.errors.join(" | "));
  } finally { await s3.close(); }
};
