// 17.12 (3): the home-screen widgets draw their pictures off the main thread (risk: «not responding» / a stuttering
// home screen on slow phones). Every widget receiver hands its broadcast to one background thread (goAsync, the
// broadcast finished in finally); the shared colours (MonthWidget.palette) and the build check's made-up «today» are
// used by one picture at a time. The drawing code itself is unchanged (CI «Widget check» pictures must stay the same).
const fs = require("fs"), path = require("path");
const { check } = require("../lib");
module.exports = async () => {
  const dir = path.join(__dirname, "..", "..", "android/app/src/main/java/az/ruqya/zapis");
  const rd = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), "utf8") : "");
  const bg = rd("WidgetBg.java"), mw = rd("MonthWidget.java"), aw = rd("AgendaWidget.java"), ad = rd("AgendaDraw.java");
  const wt = rd("WidgetTest.java"), cu = rd("Cleanup.java");
  check(/newSingleThreadExecutor/.test(bg), "one background thread draws the widgets (WidgetBg)");
  check(/finally\s*\{\s*pr\.finish\(\);/.test(bg), "the broadcast's PendingResult is finished in finally");
  check(/if \(pr == null\)\s*\{\s*safe\(work\);\s*return;/.test(bg), "a direct call without a broadcast (build check loops) still runs at once");
  const body = (src, sig) => { const i = src.indexOf(sig); if (i < 0) return ""; let k = src.indexOf("{", i), n = 0, j = k; for (; j < src.length; j++) { if (src[j] === "{") n++; else if (src[j] === "}" && --n === 0) break; } return src.slice(k, j + 1); };
  for (const [name, src] of [["MonthWidget", mw], ["AgendaWidget", aw], ["WidgetTest", wt], ["Cleanup", cu]]) {
    const b = body(src, "public void onReceive(").replace(/\/\/[^\n]*/g, "");
    check(/WidgetBg\.run\(goAsync\(\)/.test(b), name + ".onReceive hands the work to the widget thread with goAsync()");
    check(!/draw\(|render|bindTest|importAll|super\.onReceive/.test(b.replace(/WidgetBg\.run\(goAsync\(\),[^;]*;/, "")), name + ".onReceive does no drawing on the main thread");
  }
  check(/static void updateAll\(final Context ctx\)\s*\{[\s\S]{0,200}WidgetBg\.post\(/.test(mw), "the app's hand-over redraws on the widget thread, not the page's bridge thread");
  check(/synchronized \(WidgetBg\.LOCK\)\s*\{\s*return renderLocked\(/.test(mw), "the month picture holds the shared lock (palette)");
  check(/synchronized \(WidgetBg\.LOCK\)[^\n]*\n\s*return renderDayLocked\(/.test(ad) && /synchronized \(WidgetBg\.LOCK\)[^\n]*\n\s*return renderWeekLocked\(/.test(ad), "the day and week pictures hold the shared lock");
  check(/synchronized \(WidgetBg\.LOCK\)\s*\{\s*drawLocked\(/.test(aw), "day/week widget: picture and tap dates under the same lock");
  check(/synchronized \(WidgetBg\.LOCK\)\s*\{\s*AgendaDraw\.testToday = [\s\S]{0,700}finally\s*\{\s*AgendaDraw\.testToday = null;/.test(wt), "the build check's made-up «today» is set under the lock and always cleared");
  check(!/static Bitmap render(Day|Week)?\([^)]*\)\s*\{\s*(float|MonthWidget\.palette|float\[\])/.test(mw + ad), "no picture is drawn outside the lock");
};
