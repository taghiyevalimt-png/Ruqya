// 30.11 (future errors): GitHub warns on every APK, widget and backup run that the steps run on Node 20, which it
// retires, and setup-java v4 gets no more updates. Once Node 20 is gone, «Build APK», «Widget check» and «Database
// backup» stop. Every step is now a version that runs on Node 24, pinned to its exact commit (a moved tag cannot change
// what runs); no step of the old Node 20 set is left; Node for our own scripts is ≥ 22 (Node 20 ended in April 2026).
const fs = require("fs"), path = require("path");
const { check } = require("../lib");
const OLD = { // the Node 20 commits used until 29.11
  "11d5960a326750d5838078e36cf38b85af677262": "checkout v4", "cf277c60eb25467037889841efdb72551f06f6c3": "setup-java v4",
  "49933ea5288caeca8642d1e84afbd3f7d6820020": "setup-node v4", "ea165f8d65b6e75b540449e92b4886f43607fa02": "upload-artifact v4",
  "ed408507eac070d1f99cc633dbcf757c94c7933a": "setup-gradle v4", "3bb12739c298aeb8a4eeaf626c5b8d85266b0e65": "gh-release v2" };
const NODE24 = { // runs.using: node24, read from each action.yml at that commit
  "actions/checkout": "fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09", "actions/setup-java": "b6effb05e454b25005698d916606bdc6ffcbf961",
  "actions/setup-node": "a0853c24544627f65ddf259abe73b1d18a591444", "actions/upload-artifact": "b7c566a772e6b6bfb58ed0dc250532a479d7789f",
  "gradle/actions/setup-gradle": "0723195856401067f7a2779048b490ace7a47d7c", "softprops/action-gh-release": "88b783939ccdbabad21b9a37510aed7fad5f2e60",
  "reactivecircus/android-emulator-runner": "a421e43855164a8197daf9d8d40fe71c6996bb0d" };
module.exports = async () => {
  const dir = path.join(__dirname, "..", "..", ".github", "workflows");
  const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  check(files.length >= 5, "workflows found: " + files.length);
  let steps = 0;
  for (const f of files) {
    const y = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of y.matchAll(/uses:\s*([^\s@#]+)@([^\s#]+)/g)) {
      steps++;
      const [, name, ref] = m;
      check(/^[0-9a-f]{40}$/.test(ref), f + ": " + name + " pinned to an exact commit (" + ref + ")");
      check(!OLD[ref], f + ": " + name + " is not the old Node 20 " + (OLD[ref] || ""));
      check(NODE24[name] === ref, f + ": " + name + "@" + ref.slice(0, 7) + " is the checked Node 24 version");
    }
    for (const m of y.matchAll(/node-version:\s*["']?(\d+)/g)) check(+m[1] >= 22, f + ": Node " + m[1] + " for our scripts (need ≥ 22)");
  }
  check(steps >= 20, "steps checked: " + steps);
};
