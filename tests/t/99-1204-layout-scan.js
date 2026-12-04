// 04.12 (owner: «Ищи подобные ошибки в приложении»): every screen (calendar, list, Kassa today/yesterday, all statistics
// sections, all patient blocks with the filter window, registration, all settings, the new booking) — no button or chip
// whose text does not fit, no two controls on top of each other. 320 px in both looks (az, ru), 390 px sand.
const { check } = require("../lib");
const { scan } = require("../layout-scan");
module.exports = async () => {
  const f = Object.assign({}, await scan({ widths: [320], looks: [["sand", ""], ["night", "ru"]] }), await scan({ widths: [390], looks: [["sand", ""]] }));
  const bad = Object.keys(f);
  check(!bad.length, "layout problems:\n" + bad.map((k) => k + "  at: " + f[k].slice(0, 3).join(" | ")).join("\n"));
};
