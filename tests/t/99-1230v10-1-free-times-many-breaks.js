// 30.12 (growth): «Ən yaxın boş vaxtlar» asks inBreak for each half hour of 21 days and each specialist; it turned the times of EVERY break
// ever made into minutes before looking whose break it is and on which day. With 1200 breaks (they are never removed) and a closed week
// that was seconds on a phone. Whose and which day come first now; the answers are the same. Counted, not timed.
const fs = require("fs"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8").split("\n");
  const fn = (n) => { let i = src.findIndex((l) => l.startsWith("function " + n + "(")), s = src[i]; for (;;) { try { new Function(s); return s; } catch (e) { s += "\n" + src[++i]; } } };
  const st = { breaks: [] }, M = { n: 0 };
  const f = new Function("state", "M", "ui", ["parse", "wdOf", "brkOn", "brkFor", "inBreak"].map(fn).join("\n") + "\nfunction mins(t){M.n++;var p=String(t).split(':');return (+p[0])*60+(+p[1]||0)}\nreturn inBreak")(st, M, { date: "2027-01-04" });
  const day = (i) => new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10), hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"), mn = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  for (let i = 0; i < 1200; i++) st.breaks.push({ id: "b" + i, rid: i % 97 ? "r" + (i % 30) : "", start: hm(480 + (i * 35) % 900), end: hm(510 + (i * 35) % 900), from: day(i % 300), to: i % 7 ? day(i % 300) : "", days: i % 7 ? null : [1 + (i % 6)], skip: null, mday: null });
  let bad = 0, hits = 0, calls = 0; M.n = 0;
  for (let d = 200; d < 221; d++) for (let r = 0; r < 30; r += 4) for (let m = 480; m <= 1380; m += 30) {
    const date = day(d), wd = ((new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7) + 1, n0 = M.n, got = f(hm(m), 60, "r" + r, date); calls++;
    const want = st.breaks.find((b) => (!b.rid || b.rid === "r" + r) && date >= b.from && (!b.to || date <= b.to) && (!b.days || b.days.includes(wd)) && m < mn(b.end) && mn(b.start) < m + 60);
    if (got !== want) bad++; if (want) hits++;
  }
  check(!bad && hits > 50 && hits < calls, "the same answers as the plain rule: " + bad + " differ, " + hits + " of " + calls + " in a break");
  check(M.n / calls < 60, "only the breaks of this specialist and day are read: " + (M.n / calls).toFixed(1) + " times turned into minutes for one question (1200 breaks)");
};
