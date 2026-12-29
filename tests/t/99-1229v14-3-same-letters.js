// «Kim neçə seans yazıb»: the short column names of «Əli» and «Əli Məmmədov» were «Əli» and «Əli » — two columns that look the same.
const fs = require("fs"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const s = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8"), i = s.indexOf("function sessIni(rs){"), f = eval("(" + s.slice(i, s.indexOf("function sessTable", i)).trim() + ")");
  const g = (...n) => { const o = f(n.map((x, k) => ({ id: "r" + k, name: x }))); return n.map((x, k) => o["r" + k]); };
  [["Əli", "Əli Məmmədov", "İlkin"], ["Əli Məmmədov", "Əli"], ["Əli", "Əli M.", "Əli Məmmədov"], ["Dr.Günel", "Dr. Günel Əliyeva"]].forEach((n) => { const r = g(...n), v = r.map((x) => x.trim()); check(new Set(v).size === n.length, n.join(", ") + " → " + JSON.stringify(r)); });
  check(g("Əli", "İlkin").join() === "Ə,İ" && g("Leyla", "Lalə").join() === "Le,La", "short names as before");
};
