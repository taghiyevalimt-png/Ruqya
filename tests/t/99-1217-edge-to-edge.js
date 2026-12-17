// 17.12 (3) — risks F-02 and A6-R7.
// F-02: Android 15 with targetSdk 35 draws the window under the status bar, the navigation bar and the keyboard and
// ignores the bar colours. The WebView now sits in a box whose padding = the bars' / cut-out's / keyboard's insets,
// only where the system does not already keep the page out (Android 15+ AND targetSdk 35+), so phones today look the
// same. targetSdk stays 34 while the build plugin (AGP 8.5.2, tested up to 34) is not raised; the widget check gets
// an Android 15 emulator. A6-R7: every workflow runs on a fixed runner image, not the moving ubuntu-latest.
// No Android SDK here: the Java is checked by its text; CI («Build APK», «Widget check») compiles and runs it.
const fs = require("fs"), path = require("path");
const { check } = require("../lib");
const ROOT = path.join(__dirname, "..", "..");
const rd = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
module.exports = async () => {
  // ---- F-02: insets in MainActivity
  const java = rd("android/app/src/main/java/az/ruqya/zapis/MainActivity.java").replace(/\/\/[^\n]*/g, "");
  check(/box\.addView\(web,/.test(java), "the WebView is put into a box");
  check(/setContentView\(box\)/.test(java) && !/setContentView\(web\)/.test(java), "the box (not the bare WebView) is the screen");
  const e = java.indexOf("private void edgeToEdge()");
  check(e > 0, "edgeToEdge() exists");
  const body = java.slice(e, java.indexOf("\n    }\n", e));
  check(/setContentView\(box\);\s*\n\s*edgeToEdge\(\);/.test(java), "edgeToEdge() runs right after setContentView");
  check(/if \(Build\.VERSION\.SDK_INT < 35 \|\| getApplicationInfo\(\)\.targetSdkVersion < 35 \|\| box == null\) return;/.test(body),
    "only on Android 15+ with targetSdk 35+ (older phones keep the system's own gap — no double gap)");
  check(body.indexOf("return;") < body.indexOf("getInsetsController") && body.indexOf("return;") < body.indexOf("setNavigationBarContrastEnforced"),
    "API 29/30 calls stand after the version guard");
  check(/setOnApplyWindowInsetsListener/.test(body) && /requestApplyInsets\(\)/.test(body), "insets listener set and applied");
  check(/WindowInsets\.Type\.systemBars\(\)/.test(body) && /WindowInsets\.Type\.ime\(\)/.test(body) && /WindowInsets\.Type\.displayCutout\(\)/.test(body),
    "status/navigation bars, keyboard and cut-out are all kept out of the page");
  check(/v\.setPadding\(b\.left, b\.top, b\.right, b\.bottom\)/.test(body), "insets become the box's padding");
  check(/return WindowInsets\.CONSUMED;/.test(body), "the page does not get the gap a second time");
  check(/setSystemBarsAppearance\(0,[^;]*APPEARANCE_LIGHT_STATUS_BARS[^;]*APPEARANCE_LIGHT_NAVIGATION_BARS/.test(body),
    "bar icons stay light (both looks have dark bars)");
  check(/box\.setBackgroundColor\(bar\)/.test(java), "the bars' strips have the bar colour of the chosen look");
  // targetSdk 35+ needs the insets code and a build plugin that knows API 35 (AGP 8.6+)
  const app = rd("android/app/build.gradle"), root = rd("android/build.gradle");
  const tgt = +(app.match(/targetSdk\s+(\d+)/) || [])[1], cmp = +(app.match(/compileSdk\s+(\d+)/) || [])[1];
  const agp = ((root.match(/com\.android\.application'\s+version\s+'([\d.]+)'/) || [])[1] || "0").split(".").map(Number);
  check(tgt >= 34 && cmp >= tgt, "targetSdk " + tgt + ", compileSdk " + cmp);
  if (cmp >= 35) check(agp[0] > 8 || (agp[0] === 8 && agp[1] >= 6), "compileSdk 35 needs AGP 8.6+ (have " + agp.join(".") + ")");
  // ---- workflows
  const dir = path.join(ROOT, ".github", "workflows");
  let jobs = 0;
  for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
    const y = fs.readFileSync(path.join(dir, f), "utf8");
    check(!/ubuntu-latest/.test(y), f + ": no moving ubuntu-latest (A6-R7)");
    for (const m of y.matchAll(/runs-on:\s*(\S+)/g)) { jobs++; check(/^ubuntu-\d\d\.\d\d$/.test(m[1]), f + ": fixed runner image " + m[1]); }
  }
  check(jobs >= 11, "jobs checked: " + jobs);
  const wc = rd(".github/workflows/widget-check.yml");
  const api = (wc.match(/api:\s*\[([^\]]*)\]/) || [])[1] || "";
  check(/\b23\b/.test(api) && /\b33\b/.test(api) && /\b35\b/.test(api), "widget check on API 23, 33 and 35 (Android 15): " + api);
};
