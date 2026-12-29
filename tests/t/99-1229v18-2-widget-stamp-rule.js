// 29.12 (v18): pushWidget cut out of index.html, no browser: which time goes to the Android widget as «Yeniləndi» ("u").
// Not «now» while there is no internet: the saved copy's time, or the last moment online.
const fs = require("fs"), path = require("path"), vm = require("vm"), { check } = require("../lib");
module.exports = async () => {
  const h = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8"), a = h.indexOf("function pushWidget(){"), b = h.indexOf("/* The widget's colour", a);
  check(a > 0 && b > a, "pushWidget found");
  const M = 6e4; let T = Date.UTC(2026, 11, 31, 19, 50); const got = [];   // 23:50 in Baku, New Year's Eve
  const c = { JSON, Math, Object, String, Date: { now: () => T }, NATIVE: { setWidgetData: (j) => got.push(JSON.parse(j)) }, auth: { user: { id: 1 }, loaded: true, ready: true }, LANG: "az", wTheme: () => "night",
    state: { appts: [], loadedFrom: "", cacheFrom: "2026-12-01" }, today: "2026-12-31", parse: (s) => new Date(s + "T12:00Z"), ymd: (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10), addDays: (x) => x,
    localStorage: { getItem: () => String(T) }, SEEN: "s", wLast: "", wLastT: 0, wOkT: 0, lastFull: 0, lastCacheT: T - 26 * 60 * M, offline: true };
  vm.createContext(c); vm.runInContext(h.slice(a, b), c);
  const step = (name, want) => { c.pushWidget(); const g = got.splice(0).map((x) => Math.round((x.u - T) / M)); check(JSON.stringify(g) === JSON.stringify(want), name + ": minutes from now " + JSON.stringify(g) + ", expected " + JSON.stringify(want)); };
  step("opened without internet: the saved copy's time", [-26 * 60]);
  T += 12 * M; step("still without internet: nothing newer to say", []);
  c.offline = false; c.lastFull = T; step("loaded again, the same bookings: the present time at once", [0]);
  T += 5 * M; step("unchanged within 10 minutes: not handed over again", []);
  T += 5 * M; step("unchanged, 10 minutes later: the present time", [0]);
  c.offline = true; T += 20 * M; step("the internet is gone for 20 minutes: not handed over", []);
  c.LANG = "ru"; step("a change on the phone meanwhile keeps the last time online", [-20]);
  c.auth.user = null; c.pushWidget(); check(got.length === 1 && got[0].out === 1, "signed out: handed over at once");
};
