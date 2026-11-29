// 29.11 («errors that may come in the future»): Supabase ends the legacy service_role key at the end of 2026 — the
// notify function used it, so Web Push (iPhone, browser) would have stopped in January. It now uses the new secret key
// (SUPABASE_SECRET_KEYS["default"]) on «apikey» only (a new key on «Authorization: Bearer» is refused), and the legacy key
// only when the project has no new one (or the variable cannot be read).
const { execFileSync } = require("child_process"), path = require("path");
const { check } = require("../lib");
module.exports = async () => {
  const r = JSON.parse(execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(__dirname, "..", "push", "keys.mts")], { encoding: "utf8" }).trim().split("\n").pop());
  check(r.new.status === 200 && r.new.body.key === "new", "with the new key the function works and says so: " + JSON.stringify(r.new.body));
  check(r.new.headers.apikey === "sb_secret_abc_123" && !r.new.headers.Authorization, "the new key goes on apikey only: " + JSON.stringify(r.new.headers));
  check(r.legacy.status === 200 && r.legacy.body.key === "legacy" && r.legacy.headers.Authorization === "Bearer eyJlegacy.jwt.key", "without it: the legacy key as before");
  check(r.refused.status === 200 && r.refused.n === 2 && r.refused.last.Authorization === "Bearer eyJlegacy.jwt.key", "the new key refused: the same call again with the legacy key, notices go on");
  check(r.broken.status === 200 && r.broken.body.key === "legacy", "an unreadable SUPABASE_SECRET_KEYS falls back to the legacy key");
};
