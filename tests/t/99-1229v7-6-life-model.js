// The life of a booking as a whole: random cancels, restores, marks, moves, deletes and «Geri al» on this phone mixed with a colleague's
// changes on another, against an independent model of what the server must hold; and the screen must show what the server holds.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  let seed = +process.env.SEED || 20261229; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return Math.floor(seed / 65536) % n; };
  const db = L.seed(), d = L.bakuToday(1), T0 = db.appts[0], H = (n) => String(n).padStart(2, "0") + ":00"; let S = null, k = 0;
  db.appts = [10, 12, 14, 16].map((h, i) => ({ ...T0, id: L.uuid(), reader_id: L.R1, date: d, time: H(h), name: "Pasiyent" + "ABCD"[i], phone: "050 234 56 7" + i, status: "wait", follow: 0, confirmed: false, created_by: i % 2 ? L.AGENT : L.OWNER }));
  const M = {}; db.appts.forEach((a) => { M[a.id] = { st: "wait", f: 0, c: false, t: a.time }; }); const ids = Object.keys(M);
  const off = (m) => m.st === "cancel", mn = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5), sold = (m) => off(m) && m.f >= 3;
  const busy = (id, t) => ids.some((x) => x !== id && M[x] && !off(M[x]) && Math.abs(mn(M[x].t) - mn(t)) < 90);
  const hooks = { after: (ty, t, r, o) => { if (S && t === "appts") setTimeout(() => { try { S.ctl.rt(ty, t, r, o); } catch (e) {} }, 60); } };
  const s = S = await L.open(L.OWNER, { rt: true, db, hooks, init: [() => { try { localStorage.setItem("ruqya.view", "list"); } catch (e) {} }] }), log = [];
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500); await L.goDay(p, d);
    const W = (n) => p.waitForTimeout(n), row = (id) => s.db.appts.find((a) => a.id === id);
    const shut = async () => { await p.evaluate(() => { const b = document.querySelector('#sheet [data-act="close"]'); if (b && !document.getElementById("overlay").hidden) b.click(); }); await W(350); };
    const view = async (id) => { await p.click('#main [data-act="view-appt"][data-id="' + id + '"]'); await W(450); };
    const act = async (sel) => { const b = p.locator("#sheet " + sel); await b.click(); };
    const sure = async (sel) => { await act(sel); await W(680); await act(sel); await W(350); };
    const undo = () => p.evaluate(() => { const b = document.querySelector('#undo.on [data-act="undo"]'); if (b) b.click(); return !!b; });
    const remote = async (id, ch) => { const r = row(id); Object.assign(r, ch, { updated_at: new Date(Date.now()).toISOString() }); s.ctl.rt("UPDATE", "appts", { ...r }, { id }); await W(300); };
    const N = +process.env.STEPS || 45;
    for (let i = 0; i < N; i++) {
      const id = ids[rnd(4)], m = M[id], a = rnd(9); if (!m) continue; let what = "";
      if (a === 0) { if (off(m) && !sold(m)) continue; what = "cancel"; await view(id); await sure('[data-act="cancel-appt"]'); const w = { ...m }; if (sold(m)) m.f = 0; m.st = "cancel";
        if (rnd(2)) { what += "+undo"; check(await undo(), "undo offered"); m.st = w.st; m.f = w.f; } }
      else if (a === 1) { if (!off(m) || sold(m)) continue; what = "restore"; await view(id); await act('[data-act="status"]'); if (!busy(id, m.t)) m.st = "wait"; else what += " (taken)"; }
      else if (a === 2) { if (!off(m)) continue; const n = 1 + rnd(3); what = "follow " + n; await view(id); await act('[data-act="follow"][data-n="' + n + '"]'); const w = m.f; m.f = w === n ? n - 1 : n; if (m.f >= 3 && w < 3 && rnd(2)) { what += "+undo"; await W(500); check(await undo(), "undo of sold offered"); m.f = w; } }
      else if (a === 3) { if (off(m)) continue; what = "conf"; await W(1250); await view(id); await act('[data-act="conf"]'); m.c = !m.c; }
      else if (a === 4) { if (sold(m)) continue; const t = H(9 + rnd(12)); if (t === m.t) continue; what = "move " + t; await view(id); await act('[data-act="edit-appt"]'); await p.locator("#f-time").waitFor(); await W(300);
        await p.evaluate((x) => { const e = document.getElementById("f-time"); if (e.tagName === "SELECT" && !e.querySelector('option[value="' + x + '"]')) e.add(new Option(x, x)); e.value = x; e.dispatchEvent(new Event("change", { bubbles: true })); }, t);
        await act('[data-act="save-appt"]'); if (off(m) || !busy(id, t)) m.t = t; else what += " (taken)"; await W(300); await p.evaluate(() => { const e = document.getElementById("f-time"); }); }
      else if (a === 5) { what = "delete+undo"; await view(id); await sure('[data-act="del-appt"]'); if (rnd(2)) { const f = off(m) ? m.f : 0; what += " (colleague ticks)"; if (!off(m)) { m.c = !m.c; await remote(id, { confirmed: m.c }); } } check(await undo(), "undo of delete offered"); }
      else if (a === 6) { const t = H(9 + rnd(12)); if (!off(m) && busy(id, t)) continue; what = "colleague moves " + t; m.t = t; await remote(id, { time: t }); }
      else if (a === 7) { if (off(m)) { if (sold(m) || busy(id, m.t)) continue; what = "colleague restores"; m.st = "wait"; await remote(id, { status: "wait" }); } else { what = "colleague cancels"; m.st = "cancel"; await remote(id, { status: "cancel", follow: 0 }); m.f = 0; } }
      else { if (ids.filter((x) => M[x]).length < 3 || k > 1) continue; k++; what = "delete"; await view(id); await sure('[data-act="del-appt"]'); M[id] = null; await W(5400); }
      await W(420); await shut(); if (await p.locator(".draftbox [data-act='draft-drop']").count()) { await p.locator(".draftbox [data-act='draft-drop']").first().click(); await W(200); }
      log.push(what + " " + (row(id) || { name: "-" }).name);
      const bad = []; for (const x of ids) { const r = row(x), w = M[x]; if (!w) { if (r) bad.push("still there"); continue; } if (!r) { bad.push("lost"); continue; }
        const g = [r.status, +r.follow || 0, !!r.confirmed, r.time.slice(0, 5)].join(), e = [w.st, w.f, w.c, w.t].join(); if (g !== e) bad.push(r.name + " server " + g + " model " + e); }
      const scr = await p.evaluate(() => [...document.querySelectorAll("#main .card.compact")].map((c) => { const v = c.querySelector('[data-act="view-appt"]'); return v ? [v.dataset.id, c.querySelector(".time").textContent.slice(0, 5), !!c.querySelector('[data-act="status"]')].join() : ""; }).filter(Boolean).sort().join(" "));
      const exp = ids.filter((x) => M[x]).map((x) => [x, M[x].t, off(M[x]) && !sold(M[x])].join()).sort().join(" "); if (scr !== exp) bad.push("screen " + scr + " <> " + exp);
      check(!bad.length, "step " + i + ": " + bad.join("; ") + " || " + log.slice(-6).join(" > "));
    }
    check(!s.errors.length, "no page errors: " + s.errors.join(" | ")); console.log("    " + log.length + " actions: " + log.join(" > ").slice(0, 900));
  } finally { await s.close(); }
};
