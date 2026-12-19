// 19.12 (c10, round 8): what the Android widgets show vs the app, end to end. The app's real hand-over (pushWidget,
// caught through a stubbed RuqyaApp bridge) is fed to the widgets' own Java drawing code (AgendaDraw, MonthWidget —
// compiled on the desktop JVM against stubs, tests/widget-jvm.js) and what would be drawn is compared with the bookings:
// every booking of a day in time order with its specialist's colour; a live reserve with ⏳, a run-out one dimmed and
// never ✓; cancelled / «Gəlmədi» / run-out reserves left out; the totals of the day, month and week widgets = the app's;
// the same picture whatever the phone's time zone; long names cut inside the picture; 60 bookings a day; the picture
// never over the home screen's bitmap limit (1.5 screens) from 240×320 ldpi to 1440×2560; 7-day sign-out (fresh).
// Fixed here (old code FAILS): (1) leaving the app hands the waiting data to the widget at once (it waited 1.5 s — an old
// phone often stops the app first and the widget kept the old day); (2) the sign-out hand-over keeps the widget's colour.
const L = require("../lib"), W = require("../widget-jvm"), path = require("path");
const { check } = L;
const iso = (t) => new Date(t).toISOString();
module.exports = async () => {
  const repo = path.join(__dirname, "..", ".."), now = Date.now(), D = (n) => L.bakuToday(n);
  // the test reads the real clock (the Java side has no fake one): keep clear of Baku midnight
  const bm = (new Date(now + 4 * 3600e3).getUTCHours() * 60 + new Date(now + 4 * 3600e3).getUTCMinutes());
  if (bm > 1435 || bm < 3) await new Promise((r) => setTimeout(r, (bm > 1435 ? 1440 - bm + 3 : 3 - bm) * 60e3));
  const db = L.seed(), t1 = D(1), t2 = D(2), y = D(-1), far = D(70);
  db.appts = [];
  const row = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, duration: 60, phone: "050 1", price: 100, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: iso(now), updated_at: iso(now) }, o); db.appts.push(r); return r; };
  row({ date: t1, time: "15:00", name: "Beş" }); row({ date: t1, time: "09:30", name: "Bir", reader_id: L.R2 });
  row({ date: t1, time: "11:00", name: "Ləğv olan", status: "cancel" }); row({ date: t1, time: "12:00", name: "Gəlməyən", status: "noshow" });
  row({ date: t1, time: "13:00", name: "Satılan", status: "cancel", follow: 3 });
  row({ date: t1, time: "10:00", name: "Rezerv canlı", status: "hold", hold_until: iso(now + 2 * 864e5) });
  row({ date: t1, time: "10:30", name: "Rezerv bitmiş", status: "hold", hold_until: iso(now - 3600e3) });
  row({ date: t1, time: "16:00", name: "Çox uzun ad soyad ata adı Məmmədəliyev Hüseynqulu Abdurrəhmanzadə 😀", reader_id: L.R2 });
  row({ date: y, time: "10:00", name: "Dünən1" }); row({ date: y, time: "11:00", name: "Dünən gəlmədi", status: "noshow" });
  for (let i = 0; i < 60; i++) row({ date: t2, time: String(8 + Math.floor(i / 4)).padStart(2, "0") + ":" + String((i % 4) * 15).padStart(2, "0"), name: "P" + i, reader_id: i % 2 ? L.R1 : L.R2 });
  for (let i = 0; i < 6; i++) row({ date: far, time: "1" + i + ":00", name: "Uzaq" + i });
  const colorOf = { [L.R1]: "#c9a24a", [L.R2]: "#4a7fc9" };
  // the oracle: what the calendar draws for a day (not cancelled / not «Gəlmədi»; a reserve while it lasts), by time
  const oracle = (d) => db.appts.filter((a) => a.date === d && (a.status === "wait" || (a.status === "cancel" && a.follow >= 3) || (a.status === "hold" && +new Date(a.hold_until) > Date.now())))
    .sort((a, b) => a.time.localeCompare(b.time));
  const bridge = () => { window.__w = []; localStorage.setItem("ruqya.wlook", "sand"); window.RuqyaApp = { setWidgetData: (j) => window.__w.push(j), setLook: () => {}, version: () => "t" }; };
  // the phone in another time zone: the app and the widget both keep to Baku
  const s = await L.open(L.OWNER, { db, rt: true, timezoneId: "America/Los_Angeles", init: [bridge] });
  let raw;
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    await p.waitForFunction(() => window.__w.length > 0, null, { timeout: 9000 }); await p.waitForTimeout(300);
    raw = await p.evaluate(() => window.__w[window.__w.length - 1]);
    const j = JSON.parse(raw);
    // 1) the hand-over itself
    for (const d of [t1, t2, y]) {
      const o = oracle(d), it = j.d[d] || [];
      check(j.n[d] === o.length, d + ": the day's total = the calendar's: " + j.n[d] + " vs " + o.length);
      check(it.length === Math.min(o.length, 30), d + ": names sent: " + it.length);
      it.forEach((x, i) => {
        const a = o[i], nm = (a.status === "hold" ? "⏳ " : "") + a.name;
        check(nm.indexOf(x[0]) === 0 && x[0].length <= 24, d + " #" + i + " name in time order: " + x[0] + " / " + nm);
        check(x[1] === colorOf[a.reader_id], d + " #" + i + " the specialist's colour: " + x[1]);
        const [hh, mm] = a.time.split(":").map(Number); check(x[4] === hh * 60 + mm && x[3] === hh * 60 + mm + a.duration, d + " #" + i + " start/end: " + x);
        check(x[2] === (a.status === "hold" ? "h" : d < D(0) ? "p" : ""), d + " #" + i + " status: " + x[2]);
        if (a.status === "hold") check(Math.abs(x[6] - +new Date(a.hold_until)) < 1000, "reserve end handed over: " + x[6]);
      });
    }
    check(j.n[far] === 6 && j.d[far].length === 4, "far days: 4 names and the full total: " + j.n[far] + "/" + j.d[far].length);
    check(j.t === "sand" && j.l === "az" && /^\d{4}-\d{2}-\d{2}$/.test(j.f) && j.u > 0 && j.s > 0, "language, colour, from, times: " + JSON.stringify({ l: j.l, t: j.t, f: j.f, u: j.u, s: j.s }));

    // 2) (fixed) leaving the app hands over a waiting change at once — a new booking arrives, the page is hidden right away
    for (let i = 0; i < 50 && !s.ctl.rtJoined; i++) await p.waitForTimeout(100);
    check(s.ctl.rtJoined, "live updates joined");
    const nb = { id: L.uuid(), reader_id: L.R1, date: D(0), time: "23:00", duration: 30, name: "Gecə Gələn", phone: "050 2", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.OWNER, created_at: iso(Date.now()), updated_at: iso(Date.now()) };
    db.appts.push(nb);
    const pr = p.evaluate(() => new Promise((res) => {
      const iv = setInterval(() => {
        if (!/Gecə Gələn/.test(document.body.textContent)) return;
        clearInterval(iv); const n0 = window.__w.length;
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
        const got = window.__w.slice(n0).some((x) => x.indexOf("Gecə Gələn") >= 0);
        delete document.hidden; delete document.visibilityState; res(got);
      }, 15);
      setTimeout(() => { clearInterval(iv); res("timeout"); }, 9000);
    }));
    await p.waitForTimeout(50); s.ctl.rt("INSERT", "appts", nb);
    const got = await pr;
    check(got !== "timeout", "the new booking is drawn in the app");
    check(got === true, "leaving the app hands the new booking to the widget at once (it waited 1.5 s)");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }

  // 3) the Java widgets, fed with this very hand-over
  const dir = W.build(repo);
  if (!dir) { console.log("   (no javac: the drawing part is skipped)"); }
  else {
    const j = JSON.parse(raw), mOff = (d) => { const a = D(0); return (+d.slice(0, 4) - +a.slice(0, 4)) * 12 + (+d.slice(5, 7) - +a.slice(5, 7)); };
    const wOff = (d) => { const wk = (x) => { const t = new Date(x + "T12:00:00Z"); return Math.floor((t.getTime() / 864e5 - 4 - ((t.getUTCDay() + 6) % 7)) / 7); }; return wk(d) - wk(D(0)); };
    const one = (d, items, n) => Object.assign({}, j, { d: { [d]: items || j.d[d] }, n: { [d]: n == null ? j.n[d] : n } });
    const chipTexts = (r) => r.texts.filter((t) => t.color === "#ffffff");
    const plusN = (r) => r.texts.filter((t) => /^\+\d+$/.test(t.s)).reduce((s2, t) => s2 + +t.s.slice(1), 0);
    const jobs = [], tag = [];
    const add = (k, job) => { tag.push(k); jobs.push(job); };
    for (const d of [t1, t2, y]) {
      add("month " + d, { kind: "month", data: one(d), off: mOff(d), w: 360, h: 380, density: 2 });
      add("week " + d, { kind: "week", data: one(d), off: wOff(d), w: 360, h: 420, density: 2 });
      add("day " + d, { kind: "day", data: one(d), off: Math.round((new Date(d) - new Date(D(0))) / 864e5), w: 320, h: 420, density: 2 });
    }
    // a reserve whose time ran out after the hand-over: dimmed, no ✓, still not hidden until the app hands over again
    const runOut = j.d[t1].map((x) => x[2] === "h" ? x.slice(0, 6).concat([Date.now() - 1000]) : x);
    add("day x", { kind: "day", data: one(t1, runOut), off: 1, w: 320, h: 420, density: 2 });
    add("month x", { kind: "month", data: one(t1, runOut), off: mOff(t1), w: 360, h: 380, density: 2 });
    // every size × density (from the smallest a home screen allows: minResizeWidth 180 dp) — nothing drawn outside the picture, the picture within the home screen's limit
    const screens = [[240, 320, 0.75], [320, 480, 1], [480, 800, 1.5], [720, 1280, 2], [1080, 1920, 3], [1440, 2560, 4]];
    const sizes = [[180, 180], [180, 110], [250, 180], [320, 250], [360, 420]];
    for (const [sw, sh, den] of screens) for (const [w, h] of sizes.concat([[Math.floor(sw / den), Math.floor(sh / den)]])) for (const kind of ["day", "week", "month"])
      add("fit " + kind + " " + sw + "x" + sh + " " + w + "x" + h, { kind, data: kind === "month" ? one(t2) : raw, off: kind === "day" ? 1 : kind === "week" ? wOff(t1) : mOff(t2), w, h, density: den, max: Math.round(sw * sh * 1.5 * 0.6), lim: sw * sh * 1.5 });
    add("signed out", { kind: "day", data: { out: 1, l: "ru", t: "sand" } });
    add("bad data", { kind: "week", data: "not json" });
    add("fresh 6d", { kind: "fresh", off: j.s + 6 * 864e5, data: raw });
    add("fresh 8d", { kind: "fresh", off: j.s + 8 * 864e5, data: raw });
    const outs = {};
    for (const tz of ["Asia/Baku", "America/Los_Angeles", "Pacific/Kiritimati"]) outs[tz] = W.run(dir, jobs, tz);
    const R = outs["Asia/Baku"], by = (k) => R[tag.indexOf(k)];
    // the same picture in every time zone of the phone (texts and their places; the stamp is in Baku time too)
    for (const tz of Object.keys(outs)) check(JSON.stringify(outs[tz]) === JSON.stringify(R), "the widgets draw the same in time zone " + tz);
    R.forEach((r, i) => check(!r.error, tag[i] + ": no error: " + r.error));
    for (const d of [t1, t2, y]) {
      const o = oracle(d), n = o.length;
      const m = by("month " + d), mc = chipTexts(m);
      check(mc.length + plusN(m) === n, "month " + d + ": names + «+N» = the day's " + n + ": " + mc.length + "+" + plusN(m));
      mc.forEach((t, i) => { const want = (d < D(0) ? "✓" : "") + j.d[d][i][0]; check(want.indexOf(t.s) === 0 && t.s.length > 0, "month " + d + " chip " + i + ": " + t.s + " / " + want); });
      const wk = by("week " + d), wc = chipTexts(wk);
      check(wc.length + plusN(wk) === n, "week " + d + ": names + «+N» = " + n + ": " + wc.length + "+" + plusN(wk));
      wc.forEach((t, i) => { const x = j.d[d][i], want = (d < D(0) ? "✓" : "") + String(Math.floor(x[4] / 60)).padStart(2, "0") + ":" + String(x[4] % 60).padStart(2, "0") + " " + x[0]; check(want.indexOf(t.s) === 0, "week " + d + " chip " + i + ": " + t.s + " / " + want); });
      // the day widget: time, name, «–end · specialist» per row, in time order; then «+N daha»
      const dy = by("day " + d), tx = dy.texts.map((t) => t.s), rows = [];
      for (let i = 0; i < tx.length; i++) if (/^\d\d:\d\d$/.test(tx[i])) rows.push(tx[i + 1]);
      const more = (tx.find((t) => /daha — günü açın/.test(t)) || "+0").match(/\+(\d+)/)[1];
      check(rows.length + +more === n, "day " + d + ": rows + «+N daha» = " + n + ": " + rows.length + "+" + more);
      rows.forEach((t, i) => { const want = (d < D(0) ? "✓ " : "") + j.d[d][i][0]; check(want.indexOf(t) === 0 && t.length >= Math.min(want.length, 8), "day " + d + " row " + i + ": " + t + " / " + want); });
      // the colour bar of each row = the specialist's colour (sand look: as sent)
      const bars = dy.rects.filter((r2) => Math.abs((r2.r - r2.l) - 8) < 0.01);
      bars.slice(0, rows.length).forEach((b, i) => check(b.color === j.d[d][i][1] && b.alpha === (d < D(0) ? 140 : 255), "day " + d + " row " + i + " colour bar: " + b.color + "/" + b.alpha));
    }
    const dx = by("day x"), hr = dx.texts.find((t) => /Rezerv canlı/.test(t.s));
    check(hr && hr.color === "#6e5646" && !/✓/.test(hr.s), "a run-out reserve: dimmed, never ✓: " + JSON.stringify(hr));
    const mx = by("month x"), mr = mx.texts.find((t) => /Rezerv/.test(t.s) && t.color === "#ffffff"), mi = mx.texts.filter((t) => t.color === "#ffffff").indexOf(mr);
    const mrect = mx.rects.filter((r2) => r2.color === "#c9a24a" || r2.color === "#4a7fc9")[mi];
    check(mr && !/✓/.test(mr.s) && mrect && mrect.alpha === 150, "month: a run-out reserve chip dimmed: " + JSON.stringify(mrect));
    // nothing outside the picture; the picture within the limit of a home screen of that phone
    tag.forEach((k, i) => {
      if (!/^fit /.test(k)) return;
      const r = R[i], bw = r.bitmap.w, bh = r.bitmap.h;
      check(bw * bh <= jobs[i].lim, k + ": picture " + bw + "×" + bh + " within 1.5 screens (" + jobs[i].lim + " px)");
      r.texts.forEach((t) => {
        const l = t.align === "LEFT" ? t.x : t.align === "CENTER" ? t.x - t.width / 2 : t.x - t.width, rr = l + t.width;
        check(l >= -0.5 && rr <= bw + 0.5 && t.y <= bh + 0.5, k + ": «" + t.s + "» inside the picture (" + l.toFixed(1) + "…" + rr.toFixed(1) + " of " + bw + ")");
      });
    });
    check(by("signed out").texts.some((t) => /Откройте Mərkəz/.test(t.s)) && by("signed out").rects[0].color === "#cebba0", "signed out: the note, in the chosen colour");
    check(by("bad data").bitmap, "broken data: still a picture");
    check(by("fresh 6d").fresh.d && by("fresh 8d").fresh.out === 1 && by("fresh 8d").fresh.t === "sand", "7 days without the app: the widget signs out, keeping the colour");
  }

  // 4) (fixed) the sign-out hand-over carries the widget's colour, and is not handed over twice
  const s2 = await L.open(L.AGENT, { db: L.seed(), init: [bridge] });
  try {
    const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.waitForTimeout(300);
    const n0 = await p.evaluate(() => window.__w.length);
    await p.click('[data-act="logout"]'); await p.waitForTimeout(2500);
    const after = await p.evaluate((n) => window.__w.slice(n), n0);
    check(after.length >= 1 && after.every((x) => JSON.parse(x).out === 1), "signed out on the widget: " + JSON.stringify(after));
    check(after.every((x) => JSON.parse(x).t === "sand"), "the sign-out hand-over keeps the widget's colour: " + JSON.stringify(after));
    check(after.length === 1, "handed over once: " + after.length);
    check(!s2.errors.length, "no page errors: " + s2.errors.join("; "));
  } finally { await s2.close(); }
};
