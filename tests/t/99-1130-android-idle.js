// 30.11 (errors): the app signs out after 7 days without use only while its page runs, so a phone left alone (lost)
// kept its notices — the 15-minute check, the open line and the reminders — for ever, with patients' names. Now the
// Android app stops them by itself after 7 days without an opening (Notify.idle). The behaviour is checked on the
// emulator (android/test-widget.sh → notify-idle-<api>.txt, .github/workflows/widget-check.yml); here: the rule is in
// every place a notice can be shown, opening the app counts as use, and the emulator check is wired into CI.
const fs = require("fs"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const R = (f) => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
  const J = "android/app/src/main/java/az/ruqya/zapis/";
  const n = R(J + "Notify.java"), m = R(J + "MainActivity.java"), w = R(J + "WidgetTest.java"), sh = R("android/test-widget.sh"), ci = R(".github/workflows/widget-check.yml");
  check(/static boolean idle\(Context c\)[\s\S]{0,300}IDLE_MS/.test(n) && /IDLE_MS = 7L \* 24 \* 3600 \* 1000/.test(n), "Notify.idle: 7 days");
  const body = (name) => { const i = n.indexOf(name); return i < 0 ? "" : n.slice(i, i + 400); };
  check(/if \(idle\(c\)\) \{ stop\(c, true\);/.test(body("static synchronized boolean apply(")), "the check (poll → apply) stops when idle");
  check(/if \(idle\(c\)\) \{ stop\(c, true\);/.test(body("static synchronized void live(")), "the open line shows nothing when idle");
  check(/if \(idle\(c\)\) \{ stop\(c, true\);/.test(body("static void reminded(")), "a reminder's alarm shows nothing when idle");
  check(/used\(c\);[^\n]*\n\s*schedule\(c\);/.test(n), "the page turning notices on counts as use");
  check(/protected void onResume\(\)\s*\{\s*super\.onResume\(\);\s*Notify\.used\(this\);/.test(m), "opening the app counts as use");
  check(/used_ago_s/.test(w) && /used_ago_s 691200/.test(sh) && /notify-idle-\$API\.txt/.test(sh), "the emulator check: 8 days without the app");
  check(/notify-idle-\$\{\{ matrix\.api \}\}\.txt/.test(ci), "CI fails when the emulator check fails");
};
