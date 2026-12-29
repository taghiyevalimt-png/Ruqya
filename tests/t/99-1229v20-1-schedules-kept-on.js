// 29.12.2026 (errors that may come): GitHub switches off every scheduled workflow of a repository that is quiet for 60
// days, each one on its own; keepalive.yml switches them on again twice a week. backup-watch.yml (made 17.12: it writes
// to the owner when the newest good backup is older than 26 h) was not in its list: once off, it stayed off, and if the
// backups stopped too nobody would hear of it. Every workflow with a schedule must be in the list.
const fs = require("fs"), path = require("path");
const { check } = require("../lib");
module.exports = async () => {
  const dir = path.join(__dirname, "..", "..", ".github", "workflows"), rd = (f) => fs.readFileSync(path.join(dir, f), "utf8");
  const sched = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && /^\s+schedule:\s*$/m.test(rd(f)) && /^\s+- cron:/m.test(rd(f)));
  const list = ((/^\s*for wf in ([^;]+); do\s*$/m.exec(rd("keepalive.yml")) || [])[1] || "").trim().split(/\s+/);
  check(sched.length >= 3 && sched.includes("backup-watch.yml"), "(scheduled workflows found: " + sched.join(", ") + ")");
  check(sched.every((f) => list.includes(f)), "keepalive switches on every scheduled workflow: missing " + sched.filter((f) => !list.includes(f)).join(", "));
  check(list.every((f) => fs.existsSync(path.join(dir, f))), "and names only files that exist: " + list.join(", "));
};
