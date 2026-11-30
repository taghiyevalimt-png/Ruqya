// 30.11 (errors): the contacts file of one patient (iPhone share menu / download) is named after the patient, but the
// letter «ə» (U+0259, past the Latin range kept) was cut out — «Səbinə Əliyeva» → «Sbin liyeva.vcf» — and a name with
// none of the kept letters (Arabic script) gave the nameless «.vcf». The rule is checked on the script of index.html.
const fs = require("fs"), path = require("path"), { check } = require("../lib");
module.exports = async () => {
  const src = fs.readFileSync(process.env.INDEX || path.join(__dirname, "..", "..", "index.html"), "utf8");
  const m = src.match(/function vcfName\(rows\)\{[\s\S]*?\.vcf"\}\n/);
  let name;
  if (m) name = new Function(m[0] + "; return vcfName;")();
  else {   // the code before 30.11: the expression inside importContacts
    const e = src.match(/name=(rows\.length===1\?rows\[0\]\[0\][^;]*?"merkez-kontaktlar\.vcf");/);
    check(!!e, "the file name rule is found");
    name = new Function("rows", "return " + e[1]);
  }
  const one = (n) => name([[n, "050 111 22 33"]]);
  check(one("Səbinə Əliyeva") === "Səbinə Əliyeva.vcf", "«ə» stays: " + one("Səbinə Əliyeva"));
  check(one("Gülər Həsənova") === "Gülər Həsənova.vcf", "all Azerbaijani letters stay: " + one("Gülər Həsənova"));
  check(one("Ирина Петрова") === "Ирина Петрова.vcf", "Russian names stay: " + one("Ирина Петрова"));
  check(one("فاطمة") === "kontakt.vcf", "a name with no usable letter gets a real file name: " + one("فاطمة"));
  check(one("Ali/..\\:*?") === "Ali.vcf", "signs that are not allowed in file names go: " + one("Ali/..\\:*?"));
  check(name([["A", "1"], ["B", "2"]]) === "merkez-kontaktlar.vcf", "several patients: one common file");
};
