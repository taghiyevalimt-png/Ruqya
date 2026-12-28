// 28.12: the Android month widget, tall and narrow: ‹ › to a month of another year cut the title in the year («Yanvar 202»).
// The title now gets smaller letters first, as the week widget's since 23.12; a title that fits keeps its size.
const W = require("../widget-jvm"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const dir = W.build(path.join(__dirname, "../..")); if (!dir) return;   // no javac here
  // the month widget knows no test date: from any month 12 steps lead to another year
  const now = new Date(Date.now() + 4 * 36e5), y = now.getUTCFullYear(), m = now.getUTCMonth(), jobs = [], want = [];
  const az = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"], ru = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  for (const l of ["az", "ru"]) for (const [w, h] of [[180, 400], [250, 400], [320, 480]]) for (let off = -12; off <= 13; off++) {
    const k = y * 12 + m + off, yy = Math.floor(k / 12), t = (l === "ru" ? ru : az)[k % 12] + (yy === y ? "" : " " + yy);
    jobs.push({ data: { u: Date.now(), s: Date.now(), f: "2020-01-01", d: {}, n: {}, l, t: "night" }, kind: "month", off, w, h }); want.push([l + " " + w + "×" + h + " " + off, t]);
  }
  const r = W.run(dir, jobs), bad = [];
  r.forEach((x, i) => { const g = x.error || (x.texts[0] || {}).s; if (g !== want[i][1]) bad.push(want[i][0] + ": «" + g + "», expected «" + want[i][1] + "»"); });
  check(!bad.length, bad.slice(0, 6).join("\n      ") + (bad.length > 6 ? "\n      … " + bad.length : ""));
};
