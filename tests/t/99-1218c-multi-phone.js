// 18.12 (c5, round 6): several phones at once — the owner and two agents on ONE database, every change sent to the live
// line of all three (opt.hooks in lib.js), the database's overlap trigger (ruqya_no_overlap) played by hooks.before.
// After each scenario the three screens show the same bookings as the database, no page errors, a refused write says so.
const L = require("../lib");
const { check } = L;
const AG2 = "33333333-3333-4333-8333-333333333333";
const mins = (t) => { const m = /^(\d\d):(\d\d)/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : null; };
module.exports = async () => {
  const d = L.bakuToday(3), iso = (ms) => new Date(ms).toISOString(), old = iso(Date.now() - 864e5);
  const db = L.seed(); db.appts = [];
  db.staff.push({ id: AG2, name: "Aytən", role: "agent", want: null, created_at: old, hide_stats: false });
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: d, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", phone: "", created_by: L.AGENT, created_at: old, updated_at: old }, o); db.appts.push(r); return r; };
  const phones = [];
  const live = (r) => !(r.status === "cancel" || r.status === "noshow") && !(r.status === "hold" && r.hold_until && Date.parse(r.hold_until) <= Date.now());
  const hooks = {
    lag: 0,
    // ruqya_no_overlap (sql/2026-12-hold.sql), enough of it: a live row may not overlap another live row of the specialist
    before(t, m, rows, olds, dbx) {
      if (t !== "appts") return null;
      for (let i = 0; i < rows.length; i++) { const n = rows[i], o = olds[i];
        if (!live(n)) continue;
        if (o && live(o) && o.reader_id === n.reader_id && o.date === n.date && o.time === n.time && (o.duration || 90) === (n.duration || 90)) continue;
        const s = mins(n.time), e = s + (n.duration || 90);
        if (dbx.appts.some((a) => a.id !== n.id && a.reader_id === n.reader_id && a.date === n.date && live(a) && mins(a.time) < e && mins(a.time) + (a.duration || 90) > s))
          return { status: 409, body: { code: "23505", message: "Bu saat artiq tutulub" } };
      }
      return null;
    },
    after(type, t, rec, oldr) { for (const ph of phones) if (!ph.ctl.cut && ph.ctl.rt) { const go = () => { try { ph.ctl.rt(type, t, rec, oldr); } catch (e) {} }; hooks.lag ? setTimeout(go, hooks.lag) : go(); } },
  };
  const ready = async (s) => { const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); for (let i = 0; i < 60 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250); };
  mk({ time: "09:00", name: "Bir Pasiyent", phone: "050 111 22 33" });
  const own = await L.open(L.OWNER, { db, rt: true, hooks });
  const a1 = await L.open(L.AGENT, { db, rt: true, hooks });
  const a2 = await L.open(AG2, { db, rt: true, hooks, clock: Date.now() });   // its clock can be moved on (scenario 10)
  phones.push(own, a1, a2);
  const names = ["owner", "agent1", "agent2"];
  try {
    for (const s of phones) { await ready(s); await L.goDay(s.page, d); }
    const shown = (s) => s.page.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => (e.className.match(/\b(wait|paid|cancel|noshow|hold)\b/) || [""])[0] + ":" + e.textContent.replace(/\s+/g, " ").trim()).sort().join(" | "));
    const body = (s) => s.page.evaluate(() => document.body.innerText);
    // the database's live rows of day d, as the calendar shows them (time + name)
    const fromDb = () => db.appts.filter((r) => r.date === d && live(r)).map((r) => r.time.slice(0, 5) + " " + r.name).sort();
    const same = async (tag, wait = 4000) => {
      let last = "";
      for (let t = 0; t < wait; t += 250) {
        const v = await Promise.all(phones.map(shown)), want = fromDb();
        const ok = v.every((x) => x === v[0]) && want.every((w) => v[0].includes(w.slice(6))) && (v[0] ? v[0].split(" | ").length : 0) === want.length;
        if (ok) return; last = names.map((n, i) => n + ": " + v[i]).join(" ;; ") + " ;; db: " + want.join(", ");
        await own.page.waitForTimeout(250);
      }
      if (process.env.SHOT) for (let i = 0; i < 3; i++) await phones[i].page.screenshot({ path: "/tmp/c5-" + names[i] + ".png" });
      throw new Error("FAIL: " + tag + " — the screens differ from the database: " + last);
    };
    const noErr = (tag) => { for (let i = 0; i < 3; i++) check(!phones[i].errors.length, tag + ": no page errors on " + names[i] + ": " + phones[i].errors.join(" | ")); };
    const book = async (s, line) => { const p = s.page; await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.fill("#f-line", line); await p.waitForTimeout(300); };
    const save = (s) => s.page.click('#sheet [data-act="save-appt"]');
    const err = (s) => s.page.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });

    const close = (s) => s.page.evaluate(() => { const b = document.querySelector('#sheet [data-act="close"]'); if (b) b.click(); });
    // 1) both agents book the same free time within a second
    const dm = d.slice(8, 10) + "." + d.slice(5, 7);
    await book(a1, "Birinci Adam 050 201 11 11 " + dm + " 14:00 Əli");
    await book(a2, "İkinci Adam 050 202 22 22 " + dm + " 14:00 Əli");
    await Promise.all([save(a1), save(a2)]);
    await a1.page.waitForTimeout(2500);
    const at14 = db.appts.filter((r) => r.date === d && r.time.slice(0, 5) === "14:00" && live(r));
    check(at14.length === 1, "1) one booking at 14:00 in the database: " + at14.map((r) => r.name).join(", "));
    const loser = at14[0].name === "Birinci Adam" ? a2 : a1;
    check(/artıq tutulub|bu vaxt məşğuldur/.test(await body(loser)), "1) the refused phone says «Bu saat artıq tutulub» (or, when the other booking came first, «… bu vaxt məşğuldur»)");
    await close(loser);
    await same("1) same free time booked from two phones");
    noErr("1");
    const view = async (s, name) => { const p = s.page; await p.click('#cal .ev:has-text("' + name + '")'); await p.locator('#sheet .detail').waitFor(); };
    const row = (name) => db.appts.find((r) => r.name === name);
    const bcast = (type, t, rec, o) => hooks.after(type, t, Object.assign({}, rec), o || (type === "INSERT" ? null : { id: rec.id }));
    const touch = (r, ch) => { Object.assign(r, ch, { updated_at: new Date().toISOString() }); bcast("UPDATE", "appts", r); };
    const flash = (s) => s.page.evaluate(() => { const e = document.getElementById("toast"), m = document.getElementById("msg"); return [e && e.textContent, m && m.textContent, document.querySelector(".note.err, .flash") && document.querySelector(".note.err, .flash").textContent].join(" ¦ "); });

    // 2) agent1 edits (the note) while the owner cancels it
    const r2 = mk({ time: "11:00", name: "Iki Pasiyent", phone: "050 300 00 02" }); bcast("INSERT", "appts", r2);
    await same("2) before");
    await view(a1, "Iki Pasiyent"); await a1.page.click('#sheet [data-act="edit-appt"]'); await a1.page.locator("#f-note").waitFor();
    await a1.page.fill("#f-note", "zəng etdi");
    await view(own, "Iki Pasiyent"); await own.page.click('#sheet [data-act="cancel-appt"]'); await own.page.waitForTimeout(300);
    touch(row("Bir Pasiyent"), { note: "başqa telefondan" }); await own.page.waitForTimeout(700);   // a live change of another booking redraws the open card
    const sure2 = await own.page.evaluate(() => { const b = document.querySelector('#sheet [data-act="cancel-appt"]'); return b ? b.dataset.sure + " " + b.textContent : "no button"; });
    check(/bir də basın/.test(sure2), "2) the open card redrawn by a change from another phone keeps «bir də basın» (the second tap is not a first tap again): " + sure2);
    await own.page.click('#sheet [data-act="cancel-appt"]');
    await own.page.waitForTimeout(1200);
    await save(a1); await a1.page.waitForTimeout(1500);
    check(row("Iki Pasiyent").status === "cancel" && row("Iki Pasiyent").note === "zəng etdi", "2) both changes kept: " + JSON.stringify(row("Iki Pasiyent")) + " own:" + own.ctl.log.filter((l) => !/^GET/.test(l)).join(",") + " a1:" + a1.ctl.log.filter((l) => !/^GET/.test(l)).join(","));
    await same("2) edit while cancelled");
    noErr("2");

    // 3) the owner deletes while agent1 has the booking open in the form
    const r3 = mk({ time: "12:30", name: "Uc Pasiyent", phone: "050 300 00 03" }); bcast("INSERT", "appts", r3);
    await same("3) before");
    await view(a1, "Uc Pasiyent"); await a1.page.click('#sheet [data-act="edit-appt"]'); await a1.page.locator("#f-note").waitFor();
    await a1.page.fill("#f-note", "gec gələcək");
    await view(own, "Uc Pasiyent"); await own.page.click('#sheet [data-act="del-appt"]'); await own.page.waitForTimeout(700); await own.page.click('#sheet [data-act="del-appt"]');
    await own.page.waitForTimeout(6500);   // the delete goes after the 5 s of «Geri al»
    check(!row("Uc Pasiyent"), "3) deleted in the database");
    await save(a1); await a1.page.waitForTimeout(1500);
    check(!row("Uc Pasiyent"), "3) the agent's save did not bring it back");
    const m3 = await body(a1);
    check(/silinib|artıq yoxdur/.test(m3), "3) the agent is told the booking is gone: " + (await flash(a1)));
    await same("3) delete while edited");
    noErr("3");

    // 4) «Geri al» on the owner's phone after agent2 put a new booking on the freed time
    const r4 = mk({ time: "16:00", name: "Dord Pasiyent", phone: "050 300 00 04" }); bcast("INSERT", "appts", r4);
    await same("4) before");
    await view(own, "Dord Pasiyent"); await own.page.click('#sheet [data-act="cancel-appt"]'); await own.page.waitForTimeout(700); await own.page.click('#sheet [data-act="cancel-appt"]');
    await own.page.waitForTimeout(500);
    await book(a2, "Yeni Dord 050 400 00 44 " + dm + " 16:00 Əli"); await save(a2); await a2.page.waitForTimeout(800);
    check(row("Yeni Dord") && row("Yeni Dord").status === "wait", "4) agent2 booked the freed time");
    await own.page.click('#undo [data-act="undo"]'); await own.page.waitForTimeout(1500);
    check(row("Dord Pasiyent").status === "cancel", "4) «Geri al» did not put a second booking on the same time");
    check(/artıq tutulub/.test(await body(own)), "4) the owner is told why «Geri al» failed");
    await same("4) undo after the time was taken");
    noErr("4");

    // 5) «Təsdiq aldı» ticked on two phones at once
    const r5 = mk({ time: "18:00", name: "Bes Pasiyent", phone: "050 300 00 05", created_by: AG2 }); bcast("INSERT", "appts", r5);
    await same("5) before");
    await view(a2, "Bes Pasiyent"); await view(own, "Bes Pasiyent");
    await Promise.all([a2.page.click('#sheet [data-act="conf"]'), own.page.click('#sheet [data-act="conf"]')]);
    await own.page.waitForTimeout(1500);
    const confShown = (s) => s.page.evaluate(() => { const b = document.querySelector('#sheet [data-act="conf"]'); return b ? b.getAttribute("aria-pressed") : "none"; });
    const c5 = [await confShown(own), await confShown(a2)], dbc = String(!!row("Bes Pasiyent").confirmed);
    check(c5.every((x) => x === dbc), "5) both phones show the tick as the database has it (" + dbc + "): " + c5.join(","));
    await close(own); await close(a2);
    noErr("5");

    // 6) a reserve made a booking on one phone while extended on another
    const r6 = mk({ time: "13:00", duration: 60, name: "Alti Rezerv", phone: "050 300 00 06", status: "hold", hold_until: iso(Date.now() + 864e5) }); bcast("INSERT", "appts", r6);
    await same("6) before");
    await view(a1, "Alti Rezerv"); await view(own, "Alti Rezerv");
    await Promise.all([a1.page.click('#sheet [data-act="hold-more"]'), own.page.click('#sheet [data-act="hold-ok"]')]);
    await own.page.waitForTimeout(1500); await close(own); await close(a1);
    check(row("Alti Rezerv").status === "wait", "6) the reserve is a booking: " + row("Alti Rezerv").status);
    await same("6) convert vs extend");
    const holdTag = await Promise.all(phones.map((s) => s.page.evaluate(() => { const e = [...document.querySelectorAll("#cal .ev")].find((x) => /Alti Rezerv/.test(x.textContent)); return e ? /\bhold\b/.test(e.className) || /⏳/.test(e.textContent) : null; })));
    check(holdTag.every((x) => x === false), "6) no phone still shows it as a reserve: " + holdTag.join(","));
    noErr("6");

    // 7) the owner renames the specialist while agent1 has a new booking form open with him
    await book(a1, "Yeddi Adam 050 700 00 77 " + dm + " 19:00 Əli");
    const rd = db.readers.find((r) => r.id === L.R1); rd.name = "Əli Bəy"; bcast("UPDATE", "readers", rd);
    await a1.page.waitForTimeout(800);
    await save(a1); await a1.page.waitForTimeout(1500);
    check(row("Yeddi Adam") && row("Yeddi Adam").reader_id === L.R1, "7) booked with the renamed specialist");
    const hdr = await Promise.all(phones.map((s) => s.page.evaluate(() => document.body.innerText.includes("Əli Bəy"))));
    check(hdr.every(Boolean), "7) every phone shows the new name: " + hdr.join(","));
    await same("7) rename during booking");
    noErr("7");

    // 8) the owner adds a break over the time agent2 is booking right now
    await book(a2, "Sekkiz Adam 050 800 00 88 " + dm + " 21:00 Əli Bəy");
    const br = { id: L.uuid(), title: "Toplantı", start_time: "21:00", end_time: "22:00", reader_id: L.R1, days: null, date_from: d, date_to: d, skip: null, mday: null, created_at: iso(Date.now()) };
    db.breaks.push(br); bcast("INSERT", "breaks", br);
    await a2.page.waitForTimeout(800);
    await save(a2); await a2.page.waitForTimeout(1000);
    check(!row("Sekkiz Adam"), "8) not booked into the new break");
    check(/fasilədir/.test(await err(a2)), "8) agent2 is told: " + (await err(a2)));
    await close(a2);
    await same("8) break over a booking being made");
    noErr("8");

    // 9) agent1 loses the internet and edits (the note); the owner meanwhile moves the same booking; agent1 comes back
    const r9 = mk({ time: "08:00", duration: 60, name: "Doqquz Pasiyent", phone: "050 300 00 09" }); bcast("INSERT", "appts", r9);
    await same("9) before");
    a1.ctl.cut = true; a1.ctl.offline = true; a1.ctl.rtOn = false; try { a1.ctl.rtWs.close(); } catch (e) {}
    await view(a1, "Doqquz Pasiyent"); await a1.page.click('#sheet [data-act="edit-appt"]'); await a1.page.locator("#f-note").waitFor();
    await a1.page.fill("#f-note", "oflayn qeyd"); await save(a1); await a1.page.waitForTimeout(1500);
    check(/Serverlə əlaqə yoxdur|saxlanmadı/.test(await body(a1)), "9) agent1 is told the change was not saved");
    touch(r9, { time: "10:30" });   // the owner's phone moved it
    await own.page.waitForTimeout(500);
    a1.ctl.offline = false; a1.ctl.rtOn = true; a1.ctl.cut = false;
    await a1.page.waitForTimeout(12000);   // the app tries again every 10 s
    check(r9.time === "10:30" && r9.note === "", "9) nothing written while offline: " + r9.time + " «" + r9.note + "»");
    await a1.page.click('[data-act="draft-open"]'); await a1.page.locator("#f-note").waitFor();
    await save(a1); await a1.page.waitForTimeout(1500);
    check(r9.time === "10:30", "9) the draft saved later does not put back the old time over the owner's move: " + r9.time);
    check(r9.note === "oflayn qeyd", "9) the note typed offline is saved: «" + r9.note + "»");
    await close(a1);
    await same("9) offline edit vs a newer change");
    noErr("9");

    // 9b) the form is open on agent1 when the owner moves the booking; agent1 moves it too: not a silent overwrite
    await view(a1, "Doqquz Pasiyent"); await a1.page.click('#sheet [data-act="edit-appt"]'); await a1.page.locator("#f-time").waitFor();
    touch(r9, { time: "10:00" }); await a1.page.waitForTimeout(800);
    await a1.page.fill("#f-time", "11:30"); await a1.page.dispatchEvent("#f-time", "change");
    await save(a1); await a1.page.waitForTimeout(1200);
    check(r9.time === "10:00", "9b) the owner's newer time is not overwritten without a word: " + r9.time);
    check(/başqası/.test(await err(a1)), "9b) agent1 is told someone changed it meanwhile: «" + (await err(a1)) + "»");
    await a1.page.waitForTimeout(700); await save(a1); await a1.page.waitForTimeout(1200);
    check(r9.time === "11:30", "9b) a second tap saves it anyway: " + r9.time);
    await close(a1);
    await same("9b) both moved the booking");
    noErr("9b");

    // 10) agent2's live line is down: the owner renames the specialist and moves a break; agent2 must see it
    a2.ctl.cut = true; a2.ctl.rtOn = false; try { a2.ctl.rtWs.close(); } catch (e) {}
    await a2.page.clock.fastForward(30000); await a2.page.waitForTimeout(500);
    rd.name = "Əli Hoca"; bcast("UPDATE", "readers", rd);
    br.start_time = "17:00"; br.end_time = "18:00"; bcast("UPDATE", "breaks", br);
    touch(row("Bes Pasiyent"), { note: "dəyişdi" });
    let seen = -1;
    for (let m = 1; m <= 12 && seen < 0; m++) { await a2.page.clock.fastForward(60000); await a2.page.waitForTimeout(700);
      if ((await body(a2)).includes("Əli Hoca")) seen = m; }
    check(seen > 0, "10) with the live line down the rename reaches agent2 within 12 minutes (was: only with the next full load, up to an hour)");
    // quiet: with nothing changed the whole lists read every 5 minutes do not start full reloads
    await a2.page.waitForTimeout(1500); a2.ctl.log.length = 0;
    for (let m = 1; m <= 11; m++) { await a2.page.clock.fastForward(60000); await a2.page.waitForTimeout(400); }
    const full = a2.ctl.log.filter((l) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(l)).length, whole = a2.ctl.log.filter((l) => /^GET \/rest\/v1\/readers\?select=id%2Cname|^GET \/rest\/v1\/readers\?select=id,name/.test(l)).length;
    check(full === 0, "10) quiet line-down phone: no full reloads in 11 minutes: " + full);
    check(whole >= 1 && whole <= 2, "10) the small lists read whole every 10 minutes: " + whole + " " + a2.ctl.log.filter((l) => /readers/.test(l)).join(","));
    a2.ctl.cut = false; a2.ctl.rtOn = true;
    await same("10) live line down");
    noErr("10");
  } finally { if (process.env.SHOT) console.log("APPERR", JSON.stringify(db.app_errors).slice(0, 3000)); for (const s of phones) await s.close(); }
};
