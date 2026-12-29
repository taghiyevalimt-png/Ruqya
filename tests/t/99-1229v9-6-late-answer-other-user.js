// 29.12: two people on one phone: the first one's own contacts (ruqya_my_contacts) or registrations answered after he signed out and the
// next one signed in: the next one got the first one's patients as «mine» for the whole session, and no «Qeydiyyat» for half an hour.
const fs = require("fs"), path = require("path"), vm = require("vm"), { check } = require("../lib");
module.exports = async () => {
  const src = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8"), cut = (n) => { const i = src.indexOf("\nfunction " + n + "("), j = src.indexOf("\n}", i), k = src.indexOf("\n/*", i), f = src.indexOf("\nfunction ", i + 5); return src.slice(i, Math.min(j + 2, ...[k, f].filter((x) => x > j))); };
  const w = [], c = { state: { hasRegs: false, regs: [] }, ui: { tab: "day" }, auth: { user: { id: "A" }, loaded: true }, sb: {}, myC: null, myCLoading: false, myCFail: 0, regBusy: false, regT: 0, regEv: {}, rtDown: false, Date, Object, String, Array,
    today: "2026-12-29", HIST_DAYS: 731, addDays: () => "2025-01-01", agentMe: () => true, pendingMe: () => false, regFromDefault: () => "2026-10-15", bakuStart: (d) => d, mapReg: (x) => x, regSort() {}, render() {}, noPerm: () => false, reportErr() {}, fetchAll: () => new Promise((ok) => w.push(ok)), soft: () => new Promise((ok) => w.push(ok)) };
  vm.createContext(c); vm.runInContext(cut("loadMyContacts") + cut("regLoad"), c);
  c.loadMyContacts(); c.auth.user = { id: "B" }; w.shift()([{ name: "A pasiyenti", phone: "1" }]); await 0; await 0; await 0;
  check(!c.myC, "the first one's contacts are not the next one's"); c.loadMyContacts(); w.shift()([{ name: "B pasiyenti", phone: "2" }]); await 0; await 0; await 0;
  check(c.myC && c.myC[0].name === "B pasiyenti", "the next one's own are read");
  c.auth.user = { id: "A" }; c.regLoad(); c.auth.user = { id: "B" }; w.shift()([{ id: 1 }]); await 0; await 0; await 0;
  c.regLoad(); check(w.length === 1, "the next one's registrations are asked at once"); w.shift()([{ id: 2 }]); await 0; await 0; await 0; check(c.state.regs.length === 1 && c.state.regs[0].id === 2, "and shown");
};
