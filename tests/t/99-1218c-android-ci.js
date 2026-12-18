// 18.12 (c8) — the «Widget check» CI on the oldest phones the centre may use (minSdk 21: Android 5–7).
// No emulator here: the workflow and its script are checked by their text and by «bash -n»; CI runs them.
//  1. The matrix had only API 23, 33, 35: nothing ran on Android 7 (24) or 5 (21). Now 21 and 24 too (21 may not
//     turn the whole check red: its emulator image is the oldest still offered), with out-24 / checks-24 like the others.
//  2. A crash of the app was only written to crash-API.txt for the last two steps and never failed the check. Now the
//     whole run's log is read in the background and any «FATAL EXCEPTION» of az.ruqya.zapis fails the check.
//  3. The app's own screen: start + its page (Chrome remote debugging of the debug build), rotation (configChanges),
//     Back (onDestroy on Android 5–11) and reopening in the same process, force-stop + start, contacts import with the
//     permission revoked → an error, no crash.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { check } = require("../lib");
const ROOT = path.join(__dirname, "..", "..");
const rd = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
module.exports = async () => {
  const wf = rd(".github/workflows/widget-check.yml");
  const sh = rd("android/test-widget.sh");
  // 1
  const api = (wf.match(/api:\s*\[([^\]]*)\]/) || [])[1] || "";
  for (const a of ["21", "23", "24", "33", "35"]) check(new RegExp("\\b" + a + "\\b").test(api), "widget check runs on API " + a + ": " + api);
  check(/continue-on-error:\s*\$\{\{\s*matrix\.api == 21\s*\}\}/.test(wf), "only API 21 may fail without turning the check red");
  check(/git checkout --orphan checks-\$\{\{ matrix\.api \}\}/.test(wf) && /out-\$\{\{ matrix\.api \}\}/.test(wf), "pictures kept per API (checks-24, out-24)");
  // 2
  check(/adb logcat -v threadtime > "logcat-\$API\.txt"[^\n]*&/.test(sh), "the phone's log is read in the background for the whole run");
  check(sh.indexOf("logcat-$API.txt\"") < sh.indexOf("adb install -r"), "the log is read from before the install and the first start");
  check(/grep -A3 "FATAL EXCEPTION" "logcat-\$API\.txt" \| grep -c "Process: \$P"/.test(sh), "a FATAL EXCEPTION of the app is counted");
  check(/> "fatal-\$API\.txt"/.test(sh), "the crash result goes to fatal-API.txt");
  const fstep = wf.slice(wf.indexOf("FATAL EXCEPTION in the log fails the check"));
  check(/if: always\(\)/.test(fstep.slice(0, 200)) && /grep -q '\^PASS' fatal-\$\{\{ matrix\.api \}\}\.txt \|\| \{[^\n]*exit 1; \}/.test(fstep.slice(0, 600)), "the workflow fails when fatal-API.txt has no PASS");
  check(/fatal-\*\.txt/.test(wf) && /app-\*\.txt/.test(wf), "the results are uploaded and kept on the checks branch");
  // 3
  check(/settings put system user_rotation 1/.test(sh), "rotation is checked");
  check(/input keyevent 4/.test(sh), "Back (onDestroy on Android 5–11) is checked");
  check(/am force-stop \$P/.test(sh), "stop and start is checked");
  check(/pm revoke \$P android\.permission\.READ_CONTACTS/.test(sh) && /\^error java\.lang\.SecurityException/.test(sh), "contacts without permission: an error, no crash");
  check(/webview_devtools_remote_/.test(sh) && /M\(ə\|\\\\u0259\)rk/.test(sh), "the WebView shows the app's page");
  check(/grep -q '\^PASS' app-\$\{\{ matrix\.api \}\}\.txt/.test(wf), "the workflow fails when app-API.txt has no PASS");
  // the contacts list variable CJ is reused for the job count: the revoked-permission import must set its own list
  const rev = sh.slice(sh.indexOf("pm revoke"));
  check(/CJ=\$\(printf/.test(rev.slice(0, rev.indexOf("CD=$(cimport)"))), "the revoked-permission import sends a real list");
  const r = cp.spawnSync("bash", ["-n", path.join(ROOT, "android/test-widget.sh")], { encoding: "utf8" });
  check(r.status === 0, "test-widget.sh parses: " + r.stderr);
};
