// 18.12 (c10) (a tap answers at once on the oldest phones — INP): measured with CPU ×6 at 360×640, an Android 6 /
// Chrome 60 phone and 6 000 bookings, several taps held the screen 0.1–0.45 s before anything moved: ‹ ›, a specialist
// in the filter, a section of «Pasiyentlər», a period of «Statistika», «Təsdiq», ✅, a tab coming back from its kept
// picture, «Yaz» of a new booking. The whole drawing ran inside the tap. Now the tap marks its answer first (the button
// stays pressed, the chosen chip / specialist / tab / tick is lit, the window slides away) and the screen is drawn right
// after that frame — the same result, one frame later. Taps that come before the drawing only change what it will be.
// A day or tab whose picture is ready (drawn ahead) still comes in the tap itself (owner 29.11).
const L = require("../lib");
const { check } = L;
const DAY = "2026-12-17";
const add = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
function db0() {
  const db = L.seed(); db.appts = [];
  const mk = (rid, date, time, name, phone, st, extra) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: rid, date, time, duration: 60, name, phone, price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T08:00:00Z" }, extra || {}));
  for (const d of [-1, 0, 1, 2]) { mk(L.R1, add(DAY, d), "12:00", "Aysel " + d, "050 111 22 3" + (d + 2), "wait"); mk(L.R2, add(DAY, d), "14:00", "Rəşad " + d, "055 222 33 4" + (d + 2), "wait"); }
  mk(L.R1, add(DAY, 1), "16:00", "Təsdiq Lazım", "070 333 44 55", "wait");
  mk(L.R2, add(DAY, -2), "11:00", "Ləğv Etdi", "051 444 55 66", "cancel");
  return db;
}
const frames = (p, n) => p.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? setTimeout(r, 30) : requestAnimationFrame(f)); requestAnimationFrame(f); }), n || 3);
module.exports = async () => {
  // ---- structure: the splits stay ----
  const src = require("fs").readFileSync(require("path").join(__dirname, "../../index.html"), "utf8");
  const app = [...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].pop()[1];
  check(/function paintThen\(fn\)\{[^\n]*requestAnimationFrame\(function\(\)\{setTimeout\(go,0\)\}\);setTimeout\(go,200\)\}/.test(app), "paintThen: after the next frame, and a moment later on a hidden page");
  check(/var SOON_ACT=\{shift:1,today:1,filter:1,"st-sec":1,"st-per":1,"p-sec":1,[^}]*conf:1,follow:1\}/.test(app), "the taps drawn after their frame are listed");
  check(/else return;\n  if\(SOON_ACT\[act\]&&!\(\(act==="shift"\|\|act==="today"\)&&dayReady\(\)\)\)\{tapMark\(b,act\);renderSoon\(b\);return\}\n  render\(\);\n\}\);/.test(app), "the end of the tap: mark, then draw after the frame");
  check(/closeSheet\(\);renderSoon\(\);[^\n]*\n\}\nfunction saveReader/.test(app), "«Yaz»: the window goes in this frame, the day is drawn after it");
  const fol = app.slice(app.indexOf('else if(act==="follow"){'), app.indexOf('else if(act==="cancel-appt"){'));
  check(fol.length > 100 && !/\n    render\(\);/.test(fol), "✅ is not drawn twice in one tap");

  const s = await L.open(L.OWNER, { db: db0(), viewport: { width: 360, height: 640 }, clock: DAY + "T07:00:00Z", init: [() => { try { localStorage.setItem("ruqya.view", "grid"); } catch (e) {} }, null] });
  try {
    const p = s.page; await p.locator("#cal .ev").first().waitFor({ timeout: 20000 }); await p.waitForTimeout(2500);
    const label = () => p.evaluate(() => document.querySelector("#top .daynav .label").getAttribute("data-d"));
    check((await label()) === DAY, "starts on " + DAY);

    // 1. › to a day not drawn yet: in the tap only the pressed button; the day right after the frame. Three quick taps:
    //    three days on (the first may be a picture drawn ahead — that one stays in the tap, owner 29.11)
    const r1 = await p.evaluate(() => { const b = () => document.querySelector('#top [data-act="shift"][data-n="1"]'); b().click(); b().click(); const x = b(); x.click();
      return { d: document.querySelector("#top .daynav .label").getAttribute("data-d"), held: !!document.querySelector("#top .tapd") }; });
    check(r1.d !== add(DAY, 3) && r1.held, "› to a day not drawn yet: the button stays pressed, the day is not drawn inside the tap: " + JSON.stringify(r1));
    await frames(p);
    check((await label()) === add(DAY, 3), "three quick › : three days on, drawn right after: " + (await label()));
    check(await p.evaluate(() => !document.querySelector(".tapd")), "› : nothing stays pressed afterwards");
    // (a day drawn ahead while idle still comes in the tap itself: 99-1129-day-swipe, -safari-idle, -slide-whole, -smooth)
    await p.evaluate(() => document.querySelector('#top [data-act="shift"][data-n="1"]').click()); await frames(p); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = () => document.querySelector('#top [data-act="shift"][data-n="-1"]'); b().click(); b().click(); b().click(); b().click(); });
    await frames(p); await p.waitForTimeout(500);
    check((await label()) === DAY, "four ‹ : back on " + DAY + ": " + (await label()));

    // 2. a specialist: lit in the tap, the calendar after the frame
    const f1 = await p.evaluate((R1) => { const b = document.querySelector('[data-act="filter"][data-id="' + R1 + '"]'); const cols0 = document.querySelectorAll("#cal .ev").length; b.click();
      return { pressed: b.getAttribute("aria-pressed"), same: document.querySelectorAll("#cal .ev").length === cols0 }; }, L.R1);
    check(f1.pressed === "true" && f1.same, "specialist: lit in the tap, the calendar not drawn inside it: " + JSON.stringify(f1));
    await frames(p);
    const f2 = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent).join("|"));
    check(/Aysel/.test(f2) && !/Rəşad/.test(f2), "specialist: only Əli's sessions after the frame: " + f2.slice(0, 120));
    // the specialist again and ‹ › in the same moment: the day put aside meanwhile shows the right chips when it comes back
    await p.evaluate((R1) => { document.querySelector('[data-act="filter"][data-id="' + R1 + '"]').click(); document.querySelector('#top [data-act="shift"][data-n="1"]').click(); }, L.R1);
    await frames(p); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#top [data-act="shift"][data-n="-1"]').click()); await frames(p); await p.waitForTimeout(300);
    const f3 = await p.evaluate(() => ({ d: document.querySelector("#top .daynav .label").getAttribute("data-d"), on: [...document.querySelectorAll('[data-act="filter"][aria-pressed="true"]')].map((b) => b.dataset.id), ev: [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent).join("|") }));
    check(f3.d === DAY && /Rəşad/.test(f3.ev) && /Aysel/.test(f3.ev) && f3.on.every((id) => id === "all"), "everyone again, the chips say so: " + JSON.stringify(f3).slice(0, 200));

    // 3. tabs are not changed: a tab with its kept picture is there in the tap (owner 29.11)
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800);
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(800);
    check(await p.evaluate(() => { document.querySelector('#tabs [data-tab="stats"]').click(); return !document.getElementById("cal") && !!document.querySelector('[data-act="st-sec"]'); }), "Statistika (kept picture): there in the tap");

    // 4. a period of Statistika: the chip in the tap, the numbers after the frame
    const sp = await p.evaluate(() => { const b = document.querySelector('[data-act="st-sec"]:not([aria-pressed="true"])'); const h = document.getElementById("main").innerHTML; b.click();
      return { id: b.dataset.id, pressed: b.getAttribute("aria-pressed"), others: [...document.querySelectorAll('[data-act="st-sec"][aria-pressed="true"]')].length, same: document.getElementById("main").innerHTML === h }; });
    check(sp.pressed === "true" && sp.others === 1 && sp.same, "period chip lit alone in the tap, numbers not drawn inside it: " + JSON.stringify(sp));
    await frames(p);
    check(await p.evaluate((id) => document.querySelector('[data-act="st-sec"][aria-pressed="true"]').dataset.id === id, sp.id), "the period stays chosen after the drawing");

    // 4b. every quick tap counts once: three ‹ on «Bu həftə» before any drawing = three weeks back (week Saturday–Friday since 19.12)
    await p.evaluate(() => document.querySelector('#top [data-act="st-sec"][data-id="cweek"]').click()); await frames(p);
    const wk = await p.evaluate(() => { const x = document.querySelector('#main .sthead [data-act="st-wnav"][data-n="-1"]'); x.click(); x.click(); x.click(); return document.querySelector("#main .sthead").textContent; });
    check(/12 dekabr/i.test(wk), "three quick ‹ : nothing drawn inside the taps: " + wk.slice(0, 50));
    await frames(p); await p.waitForTimeout(300);
    const wh = await p.evaluate(() => document.querySelector("#main .sthead").textContent);
    check(/21 noyabr/i.test(wh), "three quick ‹ on «Bu həftə»: three weeks back, 21–27 Nov (each tap counted once): " + wh.slice(0, 50));

    // 5. Pasiyentlər → «Təsdiq»: the tick in the tap, the list after the frame; the database gets it
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(900);
    const ps = await p.evaluate(() => { const b = document.querySelector('[data-act="p-sec"][data-id="conf"]'); b.click(); return b.getAttribute("aria-pressed"); });
    check(ps === "true", "section chip lit in the tap");
    await frames(p);
    const c1 = await p.evaluate(() => { const b = document.querySelector('#plist [data-act="conf"]'); if (!b) return null; b.click(); return { id: b.dataset.id, on: b.classList.contains("on"), pressed: b.getAttribute("aria-pressed"), t: b.textContent }; });
    check(c1 && c1.on && c1.pressed === "true" && /Təsdiqləyib/.test(c1.t), "«Təsdiq aldı» → «✅ Təsdiqləyib» in the tap: " + JSON.stringify(c1));
    await frames(p); await p.waitForTimeout(500);
    check((s.db.appts.find((a) => a.id === c1.id) || {}).confirmed === true, "confirmed in the database");

    // 6. ✅ in the window of a cancelled session: the window answers in the tap; the database gets it
    await p.evaluate(() => document.querySelector('[data-act="p-sec"][data-id="cancel"]').click()); await frames(p); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#plist [data-act="view-appt"]').click()); await p.locator('#sheet [data-act="follow"]').first().waitFor({ timeout: 5000 });
    const fo = await p.evaluate(() => { document.querySelector('#sheet [data-act="follow"][data-n="1"]').click(); const b = document.querySelector('#sheet [data-act="follow"][data-n="1"]'); return b && b.getAttribute("aria-pressed"); });
    check(fo === "true", "✅ shown in the window in the tap: " + fo);
    await frames(p); await p.waitForTimeout(500);
    check(s.db.appts.find((a) => a.name === "Ləğv Etdi").follow === 1, "✅ in the database");
    await p.evaluate(() => document.querySelector('#sheet [data-act="close"]').click()); await p.waitForTimeout(500);

    // 7. «Yaz»: the window goes in the tap, the new block is drawn right after
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(800);
    await p.click("#fab"); await p.locator("#f-name").waitFor();
    await p.evaluate((R2) => { const r = document.getElementById("f-reader"); r.value = R2; r.dispatchEvent(new Event("change", { bubbles: true })); }, L.R2);
    await p.fill("#f-name", "Tez Yazılan"); await p.fill("#f-phone", "050 777 66 55");
    await p.evaluate(() => { const t = document.getElementById("f-time"); t.value = "18:00"; t.dispatchEvent(new Event("change", { bubbles: true })); });
    const sv = await p.evaluate(() => { document.querySelector('#sheet [data-act="save-appt"]').click(); return { hidden: document.getElementById("overlay").hidden, block: [...document.querySelectorAll("#cal .ev")].some((e) => /Tez Yazılan/.test(e.textContent)) }; });
    check(sv.hidden && !sv.block, "«Yaz»: the window is gone in the tap, the day is drawn after it: " + JSON.stringify(sv));
    await frames(p);
    check(await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].some((e) => /Tez Yazılan/.test(e.textContent))), "the new block is on the calendar right after the frame");
    await p.waitForTimeout(500);
    check(s.db.appts.some((a) => a.name === "Tez Yazılan" && a.date === DAY && a.time === "18:00"), "saved in the database");
    check(await p.evaluate(() => !document.querySelector(".tapd")), "nothing stays pressed");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
