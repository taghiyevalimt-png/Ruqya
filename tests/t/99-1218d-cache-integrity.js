// 18.12 (c7, round 7): client data integrity — after every kind of change (made here, rolled back, or coming by the
// live line out of order / twice / for an unknown row) the screen of this phone (two days, the patients' sections, the
// statistics of today / this week / this month) must be EXACTLY what a phone opened afresh on the same database shows.
// Any difference = a stale cache (dataGen / apIdx / pcache / stMemo / day pictures) or a wrong optimistic copy.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const today = L.bakuToday(0), tm = L.bakuToday(1), T0 = today + "T06:00:00Z";   // 10:00 in Baku
  const iso = (ms) => new Date(ms).toISOString(), t0 = Date.parse(T0);
  const db = L.seed(); db.appts = [];
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: today, time: "12:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", name: "X", phone: "", created_by: L.AGENT, created_at: iso(t0 - 3 * 864e5), updated_at: iso(t0 - 3 * 864e5) }, o); db.appts.push(r); return r; };
  // history: patients with visits, cancels, a «Satış edildi»
  for (let i = 1; i <= 6; i++) mk({ date: L.bakuToday(-i), time: "11:00", name: "Köhnə " + (i % 3), phone: "050 300 00 0" + (i % 3), status: i === 4 ? "cancel" : i === 5 ? "noshow" : "wait", created_at: iso(t0 - (i + 2) * 864e5) });
  mk({ date: L.bakuToday(-2), time: "15:00", name: "Satılan", phone: "050 300 00 09", status: "cancel", follow: 3 });
  mk({ date: today, time: "08:00", name: "Səhər", phone: "050 400 00 01", created_at: iso(t0 - 3600e3) });          // done
  const a12 = mk({ date: today, time: "12:00", name: "Günorta", phone: "050 400 00 02", created_at: iso(t0 - 7200e3) });
  const a14 = mk({ date: today, time: "14:00", name: "Axşam", phone: "050 400 00 03", reader_id: L.R2 });
  const a16 = mk({ date: today, time: "16:00", name: "Ləğvlik", phone: "050 400 00 04" });
  const tm1 = mk({ date: tm, time: "11:00", name: "Sabahkı", phone: "050 400 00 05" });
  const hold2 = mk({ date: L.bakuToday(6), time: "12:00", name: "Rezerv İki", phone: "050 400 00 07", status: "hold", hold_until: iso(t0 + 2 * 864e5) });
  const hold = mk({ date: L.bakuToday(5), time: "12:00", name: "Rezervli", phone: "050 400 00 06", status: "hold", hold_until: iso(t0 + 2 * 864e5) });
  const phones = [];
  const hooks = { mute: false, after(type, t, rec, oldr) { if (hooks.mute) return; for (const ph of phones) if (ph.ctl.rt) { try { ph.ctl.rt(type, t, rec, oldr); } catch (e) {} } } };
  const ready = async (s) => { const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); };
  const A = await L.open(L.OWNER, { db, rt: true, hooks, clock: T0, lang: "az" });
  phones.push(A);
  const p = A.page;
  // what the screen shows: the two days (blocks with their class), the patients' sections, the statistics
  const shut = async (pg) => { for (let i = 0; i < 4; i++) { const on = await pg.evaluate(() => { const b = document.querySelector('#sheet [data-act="close"]'); const o = document.getElementById("overlay"); if (b && o && !o.hidden) { b.click(); return true; } return false; }); if (!on) return; await pg.waitForTimeout(400); } };
  const shot = async (pg) => {
    const out = {}; await shut(pg);
    const tab = async (t) => { await pg.click('#tabs [data-tab="' + t + '"]'); await pg.waitForTimeout(900); };
    await tab("day");
    for (const d of [today, tm]) {
      await L.goDay(pg, d); await pg.waitForTimeout(500);
      out["day " + d] = await pg.evaluate(() => [...document.querySelectorAll("#cal .ev, #main .card")].map((e) => (e.className.match(/\b(wait|paid|cancel|noshow|hold|gold|vip|sold)\b/g) || []).join(".") + ":" + e.textContent.replace(/\s+/g, " ").trim()).sort().join(" | "));
    }
    await tab("patients");
    for (const sec of ["all", "cancel", "hold", "lost"]) {
      await pg.click('[data-act="p-sec"][data-id="' + sec + '"]'); await pg.waitForTimeout(500);
      out["patients " + sec] = await pg.evaluate(() => { const l = document.getElementById("plist"); return l ? l.innerText.replace(/\s+/g, " ").trim() : "—"; });
    }
    await tab("stats");
    for (const sec of ["today", "cweek", "cmonth"]) {
      await pg.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await pg.waitForTimeout(500);
      out["stats " + sec] = await pg.evaluate(() => document.getElementById("main").innerText.replace(/\s+/g, " ").trim());
    }
    await tab("day"); await L.goDay(pg, today);
    return out;
  };
  const bad = [];
  const same = async (tag) => {
    await p.waitForTimeout(1500);
    const now = await p.evaluate(() => Date.now());
    const B = await L.open(L.OWNER, { db, clock: now, lang: "az" });
    try {
      await ready(B); await B.page.waitForTimeout(2500);
      const [x, y] = [await shot(p), await shot(B.page)];
      for (const k of Object.keys(y)) if (x[k] !== y[k]) bad.push(tag + " — " + k + ":\n   this phone: " + x[k].slice(0, 400) + "\n   fresh:      " + y[k].slice(0, 400));
      check(!B.errors.length, tag + ": no errors on the fresh phone: " + B.errors.join(" | "));
    } finally { await B.close(); }
    check(!A.errors.length, tag + ": no page errors: " + A.errors.join(" | "));
  };
  const view = async (name) => { await L.goDay(p, (db.appts.find((r) => r.name === name) || {}).date || today); await p.click('#cal .ev:has-text("' + name + '"), #main .card:has-text("' + name + '")'); await p.locator("#sheet .detail").waitFor(); };
  const close = () => shut(p);
  const bcast = (type, t, rec, o) => hooks.after(type, t, Object.assign({}, rec), o || (type === "INSERT" ? null : { id: rec.id }));
  try {
    await ready(A); for (let i = 0; i < 60 && !A.ctl.rtJoined; i++) await p.waitForTimeout(250);
    await p.waitForTimeout(1500);
    await same("0) start");
    // 1) a new booking through the form
    await L.goDay(p, today);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    await p.fill("#f-line", "Yeni Adam 050 500 00 01 " + today.slice(8, 10) + "." + today.slice(5, 7) + " 18:00 Əli"); await p.waitForTimeout(300);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1200);
    check(db.appts.some((r) => r.name === "Yeni Adam"), "1) the new booking is saved");
    await same("1) new booking");
    // 2) a booking renamed and moved to tomorrow through «Dəyiş»
    await view("Günorta"); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor();
    await p.fill("#f-name", "Günorta Yeni"); await p.fill("#f-date", tm).catch(() => {}); await p.dispatchEvent("#f-date", "change").catch(() => {});
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1200); await close();
    check(db.appts.some((r) => r.name === "Günorta Yeni"), "2) the rename is saved");
    await same("2) renamed / moved");
    // 3) cancel (two taps), then «Geri al»
    await view("Ləğvlik"); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(750); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(800);
    await same("3) cancelled");
    await view("Axşam"); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(750); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(500);
await p.waitForTimeout(800);
    await same("3b) cancelled and taken back");
    // 4) a cancelled booking sold (✅✅✅)
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500);
    await p.click('#plist .card:has-text("Ləğvlik") [data-act="view-appt"]'); await p.locator("#sheet .detail").waitFor();
    await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(900); await close();
    check(db.appts.find((r) => r.id === a16.id).follow === 3, "4) sold on the server");
    await same("4) sold");
    // 5) a reserve becomes a booking
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(500);
    await p.click('#plist [data-act="hold-ok"][data-id="' + hold.id + '"]'); await p.waitForTimeout(900);
    check(db.appts.find((r) => r.id === hold.id).status === "wait", "5) the reserve is a booking on the server");
    await same("5) reserve → booking");
    // 6) deleted (waits 5 s for «Geri al»)
    await view("Sabahkı"); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(750); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(6500);
    check(!db.appts.some((r) => r.id === tm1.id), "6) deleted on the server");
    await same("6) deleted");
    // 7) a write refused by the server: the screen goes back to what the server has
    await view("Səhər"); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor();
    await p.fill("#f-name", "Səhər Rədd"); A.ctl.failWrite = { status: 500, body: { code: "XX000", message: "boom" } };
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1500); await close();
    await p.click('[data-act="draft-drop"]').catch(() => {});
    await same("7) refused write rolled back");
    // 8) the live line: another phone's changes — an UPDATE before its INSERT, the same INSERT twice, a DELETE of an unknown row
    const now = iso(Date.now() + 1000);
    const o1 = { id: L.uuid(), reader_id: L.R2, date: today, time: "19:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", name: "Uzaq Adam", phone: "050 600 00 01", created_by: L.AGENT, created_at: now, updated_at: now };
    db.appts.push(o1);
    bcast("UPDATE", "appts", o1); bcast("INSERT", "appts", o1); bcast("INSERT", "appts", o1);
    bcast("DELETE", "appts", null, { id: L.uuid() });
    await same("8) live: update before insert, insert twice, unknown delete");
    // 9) the live line: a rename of a patient on another phone, then a cancel there
    const r14 = db.appts.find((r) => r.id === a14.id); Object.assign(r14, { name: "Axşam Başqa", updated_at: iso(Date.now() + 2000) }); bcast("UPDATE", "appts", r14);
    await same("9) live rename");
    Object.assign(r14, { status: "noshow", updated_at: iso(Date.now() + 3000) }); bcast("UPDATE", "appts", r14);
    await same("9b) live noshow");
    // 10) the live line: a delete from another phone
    db.appts = db.appts.filter((r) => r.id !== o1.id); A.db.appts = db.appts; bcast("DELETE", "appts", null, { id: o1.id });
    await same("10) live delete");
    // 11) a specialist renamed
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400);
    await p.click('#top [data-act="set-sec"][data-id="spec"]').catch(() => {}); await p.waitForTimeout(300);
    await p.click('#main [data-act="edit-reader"][data-id="' + L.R2 + '"]'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", "İlkin Yeni"); await p.click('#sheet [data-act="save-reader"]'); await p.waitForTimeout(1000);
    check(db.readers.find((r) => r.id === L.R2).name === "İlkin Yeni", "11) renamed on the server");
    await same("11) specialist renamed");
    // 12) «Geri al» after the live line already brought this phone's own cancel back (the row object was replaced):
    //     the undo changed the old, replaced object — the screen kept «Ləğv» while the server had the booking again
    await view("Yeni Adam"); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(750); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(800);
    hooks.mute = true;   // the echo of the undo is late (a slow live line): the screen must not wait for it
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500);
    check(db.appts.find((r) => r.name === "Yeni Adam").status === "wait", "12) the undo reached the server");
    const yb = await p.evaluate(() => { const e = [...document.querySelectorAll("#cal .ev, #main .card")].find((x) => /Yeni Adam/.test(x.textContent)); return e ? e.className : "none"; });
    if (/cancel/.test(yb)) bad.push("12) at once after «Geri al» the block is still cancelled: " + yb);
    await same("12) cancel → echo → «Geri al»");
    hooks.mute = false;
    // 13) the same for a reserve given back («Rezervi ləğv et» → «Geri al»)
    await view("Rezerv İki"); await p.click('#sheet [data-act="hold-drop"]'); await p.waitForTimeout(900); await close();
    hooks.mute = true;
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500);
    check(Date.parse(db.appts.find((r) => r.name === "Rezerv İki").hold_until) > Date.now(), "13) the reserve is back on the server");
    await same("13) reserve dropped → echo → «Geri al»");
    hooks.mute = false;
    if (bad.length) throw new Error("FAIL: the screen differs from a fresh load:\n" + bad.join("\n"));
  } finally { await A.close(); }
};
