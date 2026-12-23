// 23.12 (time ahead): the Android widgets around the new year. The day widget wrote the year after the weekday («1 yanvar, Cümə
// 2027»); the week widget's title of 28 December – 3 January did not fit and was cut in the middle of the year («28 dekabr – 3
// yanvar 2»), at the smallest size it was «28 dekabr –». Now: «1 yanvar 2027, Cümə»; the title gets smaller letters until it
// fits, and a week that begins or ends in the current year needs no year.
const W = require("../widget-jvm"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const dir = W.build(path.join(__dirname, "../..")); if (!dir) return;   // no javac here
  const data = (l) => ({ u: Date.now(), s: Date.now(), f: "2026-10-01", d: {}, n: {}, l, t: "night" }), jobs = [], want = [];
  const add = (l, kind, today, off, w, i, s) => { jobs.push({ data: data(l), kind, today, off, w, h: 250 }); want.push([kind + " " + l + " " + today + " " + off + " " + w, i, s]); };
  add("az", "day", "2026-12-31", 1, 320, 1, "1 yanvar 2027, Cümə");
  add("ru", "day", "2027-01-01", -1, 320, 1, "31 декабря 2026, Четверг");
  add("az", "day", "2026-12-31", 2, 320, 1, "2 yanvar 2027");
  add("az", "day", "2026-12-30", 1, 320, 1, "31 dekabr, Cümə axşamı");
  for (const w of [180, 250, 320]) {
    add("az", "week", "2026-12-29", 0, w, 0, "28 dekabr – 3 yanvar"); add("ru", "week", "2027-01-02", 0, w, 0, "28 декабря – 3 января");
    add("az", "week", "2026-12-25", 0, w, 0, "21–27 dekabr"); add("az", "week", "2026-12-29", 2, w, 0, "11–17 yanvar 2027");
  }
  const r = W.run(dir, jobs), bad = [];
  r.forEach((x, i) => { const [n, k, s] = want[i], g = x.error || (x.texts[k] || {}).s; if (g !== s) bad.push(n + ": «" + g + "», expected «" + s + "»"); });
  check(!bad.length, bad.join("\n      "));
};
