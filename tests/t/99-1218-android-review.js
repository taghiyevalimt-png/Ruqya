// 18.12 (4) — Android wrapper review for the oldest phones (API 21–25, 1–2 GB of memory).
// No Android SDK here: the Java is checked by its text; CI («Build APK», «Widget check») compiles and runs it.
//  1. Back on Android 5–11 closes the screen but the process stays: the WebView was never destroyed, so the old page
//     (timers, polling, realtime) kept running in memory next to the new one at the next opening → onDestroy.
//  2. Android 5–9 «save as» (CREATE_DOCUMENT): the file waited only in memory; Android often closes the app behind that
//     screen on a small phone → the chosen file was created empty and deleted, nothing saved. Now it waits in the
//     cache folder and its name survives the restart (onSaveInstanceState).
//  3. The activity is exported: unreadable extras from another app (BadParcelableException) closed the app in jump().
//  4. Contacts import thread caught only Exception: OutOfMemoryError on a huge list closed the app.
//  5. Android 7+ closes the app when the saved state is over ~1 MB: the WebView's state is kept only when small.
const fs = require("fs"), path = require("path");
const { check } = require("../lib");
const ROOT = path.join(__dirname, "..", "..");
const rd = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const body = (src, sig) => {
  const i = src.indexOf(sig);
  if (i < 0) return "";
  return src.slice(i, src.indexOf("\n    }\n", i));
};
module.exports = async () => {
  const java = rd("android/app/src/main/java/az/ruqya/zapis/MainActivity.java").replace(/\/\/[^\n]*/g, "");
  // 1
  const d = body(java, "protected void onDestroy()");
  check(d, "MainActivity.onDestroy exists");
  check(/web\.destroy\(\)/.test(d) && /web = null/.test(d) && /removeView\(web\)/.test(d), "onDestroy detaches and destroys the WebView");
  check(/super\.onDestroy\(\)/.test(d), "onDestroy calls super");
  // 2
  check(!/byte\[\]\s+pendingSave/.test(java), "the file to save is not kept only in memory");
  const a = body(java, "private boolean askWhere(");
  check(/new java\.io\.FileOutputStream\(pendingFile\(\)\)/.test(a), "askWhere writes the file into the cache folder first");
  check(a.indexOf("FileOutputStream") < a.indexOf("runOnUiThread"), "the disk write is on the bridge thread, not the main thread");
  check(/getCacheDir\(\)/.test(java), "the waiting file is in the app's cache folder");
  const s = body(java, "protected void onSaveInstanceState(");
  check(/out\.putString\(SAVE_NAME, pendingName\)/.test(s), "the file's name is kept over a restart");
  const c = body(java, "protected void onCreate(");
  check(/pendingName = state\.getString\(SAVE_NAME\)/.test(c), "the file's name is restored after a restart");
  const r = body(java, "protected void onActivityResult(");
  check(/new java\.io\.FileInputStream\(src\)/.test(r) && /src\.delete\(\)/.test(r), "the result copies the waiting file and removes it");
  check(!/bytes != null/.test(r), "no «file gone» case after a restart");
  // 3
  const j = body(java, "private static String jump(");
  check(/try \{[\s\S]*getStringExtra\("what"\)[\s\S]*\} catch \(RuntimeException/.test(j), "unreadable extras do not crash jump()");
  // 4
  const ci = body(java, "private void runContactsImport()");
  check(/catch \(Throwable/.test(ci), "the contacts thread catches every error (out of memory too)");
  // 5
  check(/web\.saveState\(s\)/.test(s) && /dataSize\(\) < 300000/.test(s), "the WebView's state is saved only when small");
};
