// 01.01.2027 (r8): every screen and window of the three roles on a database as big as the real one (tests/live-scan.js): no word broken
// inside, nothing wider than the phone, no text cut or lying on another, no Azerbaijani words left in the Russian text.
const { check } = require("../lib");
const { scan } = require("../live-scan");
module.exports = async () => {
  const f = Object.assign({}, await scan({ widths: [360], looks: ["sand"], roles: ["admin", "spec"], wait: 200 }), await scan({ widths: [320], looks: ["night-ru"], roles: ["admin", "agent"], wait: 200 }));
  // rows that are moved sideways on purpose; a one-line note of a card; windows a covered break does not open
  const meant = /^(SCROLLS div\.(cal|hscroll|psrow|spbar)|ELLIPSIS |NO CLICK )/, bad = Object.keys(f).filter((k) => !meant.test(k));
  check(!bad.length, "on the real amount of data:\n" + bad.map((k) => k + "  at: " + f[k].slice(0, 3).join(" | ")).join("\n"));
};
