// 19.12 (round 8, statistics by role and hand corrections): the «Ümumi cədvəl» shows every worker with a role (A5-02) and
// the people who wrote sessions of the period that are not counted in its sales numbers yet (a future session written
// before the period) as rows with 0 — an admin can touch their numbers, but the correction window said «Bu sətir artıq
// yoxdur» (statEditSheet looked only at the sales rows): an admin who wrote nothing could not type his WP / SŞ requests,
// and the «Adsız» row of a removed author neither. Also checked here (the owner's rules, an independent calculation):
// a correction of the current week is stored with that week's SATURDAY, the old Friday-week correction (period_start
// 04.12, per week) is shown nowhere and breaks nothing, a month correction of 04.12 (a month start) counts, the agent
// sees and corrects only his own row, offline nothing is sent, the hidden agent is counted nowhere.
const L = require("../lib");
const { check, OWNER, AGENT, SPEC, R1, R2 } = L;
module.exports = async () => {
  const CLOCK = "2026-12-22T09:00:00Z";   // Tuesday 13:00 Baku: the week is Sat 19.12 – Fri 25.12
  const ID = (n) => "eeeeeeee-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const AD2 = ID(5), HID = ID(4), GONE = ID(9);
  const at = (d, h) => new Date(Date.parse(d + "T00:00:00Z") + (h - 4) * 36e5).toISOString();   // Baku hour → UTC
  const mkDb = () => {
    const db = L.seed();
    db.staff.push({ id: AD2, name: "Şəms", role: "admin", want: null, created_at: "2026-09-01T00:00:00Z", hide_stats: false },
      { id: HID, name: "Gizli agent", role: "agent", want: null, created_at: "2026-09-01T00:00:00Z", hide_stats: true });
    const ap = (o) => Object.assign({ id: L.uuid(), reader_id: R1, time: "10:00", duration: 60, name: "P " + Math.random().toString(36).slice(2, 7), phone: "050 3" + String(Math.floor(Math.random() * 1e6)).padStart(6, "0"),
      price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, hold_until: null, booked_at: null }, o, { created_at: o.created_at, updated_at: o.created_at });
    db.appts = [
      ap({ date: "2026-12-20", created_by: AGENT, created_at: at("2026-12-20", 9) }),            // this week: written + done
      ap({ date: "2026-12-21", created_by: AGENT, created_at: at("2026-12-19", 9), status: "cancel" }),   // written, cancelled
      ap({ date: "2026-12-08", created_by: AGENT, created_at: at("2026-12-06", 9) }),            // week 05.12–11.12
      ap({ date: "2026-12-10", created_by: AGENT, created_at: at("2026-12-04", 12) }),           // written Fri 04.12 (week 28.11–04.12)
      ap({ date: "2026-12-20", created_by: HID, created_at: at("2026-12-20", 9), reader_id: R2 }),   // hidden agent: nowhere
      ap({ date: "2026-12-24", created_by: GONE, created_at: at("2026-12-10", 9), reader_id: R2 }),   // removed author, future session of this week
    ];
    const ed = (per, s, k, col, value) => ({ id: L.uuid(), kind: "sales", per, period_start: s, agent_id: k, col, value, updated_by: OWNER, updated_at: CLOCK });
    db.stat_edits = [ed("week", "2026-12-04", AGENT, "a", 500), ed("month", "2026-12-04", AGENT, "w", 7)];
    return db;
  };
  const cell = (p, per, id, col) => p.locator('[data-st="big-' + per + '"] [data-act="st-edit"][data-id="' + id + '"][data-col="' + col + '"]');
  const big = (p, per) => p.evaluate((per) => { const t = document.querySelector('[data-st="big-' + per + '"] table'); if (!t) return null;
    const sub = [...t.querySelectorAll("thead tr.sub th")].map((x) => x.textContent.trim());
    const rows = {}; t.querySelectorAll("tbody tr").forEach((r) => { const c = [...r.cells].map((x) => x.textContent.trim()); rows[c[0]] = c; });
    return { sub, rows, foot: [...t.querySelector("tfoot tr").cells].map((x) => x.textContent.trim()) }; }, per);
  const open = async (p) => { await p.locator("#se-v, #sheet .hint").first().waitFor({ timeout: 3000 }).catch(() => {}); return p.evaluate(() => ({ input: !!document.getElementById("se-v"), text: document.getElementById("sheet").textContent })); };

  // ---------- admin ----------
  let db = mkDb(), s = await L.open(OWNER, { db, clock: CLOCK });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await L.goSec(p, "cweek"); await p.waitForTimeout(400);
    let B = await big(p, "cweek");
    check(B && B.rows["Şəms"] && B.rows["Adsız"] && !B.rows["Gizli agent"], "this week: the admin who wrote nothing and «Adsız» are rows, the hidden agent is not: " + JSON.stringify(B && Object.keys(B.rows)));
    const ya = B.sub.indexOf("Yazdı") + 1, ug = B.sub.indexOf("Uğurlu") + 1, lg = B.sub.indexOf("Ləğv") + 1;
    check(B.rows["Nurlana"][ya] === "2" && B.rows["Nurlana"][ug] === "1" && B.rows["Nurlana"][lg] === "1", "Nurlana this week Yazdı 2 / Uğurlu 1 / Ləğv 1: " + B.rows["Nurlana"]);
    // the admin who wrote nothing: his WP can be typed in
    await cell(p, "cweek", AD2, "w").click(); let o = await open(p);
    check(o.input && !/Bu sətir artıq yoxdur/.test(o.text), "an admin without bookings: the correction window opens (not «Bu sətir artıq yoxdur»): " + o.text.slice(0, 80));
    if (o.input) {
      await p.fill("#se-v", "5"); await p.click('[data-act="st-edit-save"]'); await p.waitForTimeout(900);
      const e = s.db.stat_edits.find((x) => x.agent_id === AD2);
      check(e && e.per === "week" && e.period_start === "2026-12-19" && e.col === "w" && +e.value === 5, "the correction of this week is stored with its Saturday: " + JSON.stringify(e));
      B = await big(p, "cweek"); const wp = B.sub.indexOf("WP") + 1;
      check(B.rows["Şəms"][wp] === "5" && B.foot[wp] === "5", "the typed WP is in the cell and in «Cəmi»: " + B.rows["Şəms"][wp] + " / " + B.foot[wp]);
    }
    // «Adsız» (removed author, only a future session of this week): its window opens too
    await cell(p, "cweek", "-", "w").click(); o = await open(p);
    check(o.input && !/Bu sətir artıq yoxdur/.test(o.text), "«Adsız»: the correction window opens: " + o.text.slice(0, 80));
    await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
    // offline: nothing is sent
    s.ctl.log.length = 0; s.ctl.offline = true; await p.evaluate(() => window.dispatchEvent(new Event("offline")));
    await cell(p, "cweek", AGENT, "s").click(); o = await open(p);
    if (o.input) { await p.fill("#se-v", "9"); await p.click('[data-act="st-edit-save"]'); await p.waitForTimeout(600); }
    check(!s.db.stat_edits.some((x) => x.col === "s"), "offline: no correction is written");
    await p.click('#sheet [data-act="close"]').catch(() => {}); s.ctl.offline = false; await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(800);
    // the old Friday week (04.12, per week) is nowhere; the week 05.12–11.12 has Nurlana's computed Yazdı 1
    await L.goSec(p, "week"); await p.waitForTimeout(300); await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await p.waitForTimeout(400);
    const lab = await p.evaluate(() => document.querySelector("#main .sthead .label").textContent);
    B = await big(p, "week");
    check(/5 dek/i.test(lab) && B.rows["Nurlana"][B.sub.indexOf("Yazdı") + 1] === "1", "week 05.12–11.12: Nurlana Yazdı 1 (the old Friday-week 500 is ignored): " + lab + " " + B.rows["Nurlana"]);
    const txt = await p.evaluate(() => document.getElementById("main").textContent);
    check(!/500/.test(txt), "the old Friday-week correction is shown nowhere");
    // the month correction of 04.12 counts in «Bu ay»
    await L.goSec(p, "cmonth"); await p.waitForTimeout(400); B = await big(p, "cmonth");
    check(B.rows["Nurlana"][B.sub.indexOf("WP") + 1] === "7", "the month correction (04.12) is in «Bu ay»: " + B.rows["Nurlana"]);
    check(!s.errors.length, "admin: no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }

  // ---------- agent: only his own row, only his own cells ----------
  db = mkDb(); s = await L.open(AGENT, { db, clock: CLOCK });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await L.goSec(p, "cweek"); await p.waitForTimeout(400);
    const B = await big(p, "cweek");
    check(B && Object.keys(B.rows).join() === "Nurlana", "the agent sees only his own row: " + JSON.stringify(B && Object.keys(B.rows)));
    const ids = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-act="st-edit"]')].map((b) => b.dataset.id))]);
    check(ids.length === 1 && ids[0] === AGENT, "the agent can touch only his own numbers: " + ids);
    await cell(p, "cweek", AGENT, "a").click(); const o = await open(p);
    check(o.input, "the agent's own correction window opens");
    await p.fill("#se-v", "3"); await p.click('[data-act="st-edit-save"]'); await p.waitForTimeout(900);
    const e = s.db.stat_edits.find((x) => x.agent_id === AGENT && x.per === "week" && x.period_start !== "2026-12-04");
    check(e && e.period_start === "2026-12-19" && +e.value === 3 && e.col === "a", "the agent's correction: " + JSON.stringify(e));
    const t = await p.evaluate(() => document.querySelector(".pertot b.num").textContent);
    check(t === "3", "the tile «Yazdı» follows the correction: " + t);
    check(!s.errors.length, "agent: no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }

  // ---------- specialist: only his own column, nobody hidden ----------
  db = mkDb(); s = await L.open(SPEC, { db, clock: CLOCK });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await L.goSec(p, "cweek"); await p.waitForTimeout(400);
    const rows = await p.evaluate(() => [...document.querySelectorAll('[data-st="spag-cweek"] tbody tr, [data-st="spag-cweek"] tfoot tr')].map((r) => [...r.cells].map((c) => c.textContent.trim()).join("|")));
    // Əli (R1) this week: Nurlana wrote 2 (one cancelled), 1 done, 1 cancelled; the hidden agent's and the removed author's are on R2
    check(rows.join(";") === "Nurlana|2|1|1;Cəmi|2|1|1", "the specialist's «Sizə kim neçə seans yazıb»: " + rows.join(";"));
    check(!(await p.locator('[data-act="st-edit"]').count()), "the specialist corrects nothing");
    check(!s.errors.length, "specialist: no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
