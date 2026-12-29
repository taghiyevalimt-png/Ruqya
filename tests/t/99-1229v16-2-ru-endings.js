// 29.12 (v16): Russian sentences with a number put before a word that must agree with it: «Из 21 отмен … 1 записаны», «1 чел. ждут роль»,
// «1 чел. будут добавлены». The number now stands after a colon or a dash.
const fs = require("fs"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const s = fs.readFileSync(path.resolve(__dirname, "../../index.html"), "utf8");
  const ru = (s.match(/":"(?:[^"\\]|\\.)*"/g) || []).map((x) => x.slice(3, -1)).filter((x) => /[а-яё]/i.test(x));
  check(ru.length > 500, "the Russian texts were not found");
  const bad = ru.filter((x) => /\{[a-z]\} (отмен |записаны|записан[аы]? ещё|чел\. (ждут|будут))/.test(x));
  check(!bad.length, "a word that does not agree with 1, 21, …:\n" + bad.join("\n"));
};
