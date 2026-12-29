// 29.12 (growth): an agent with thousands of own patients. For every patient without a booking in the loaded weeks the app
// went through the agent's whole list (ruqya_my_contacts) to know whether the patient is his — patients × own patients, again
// at every change while «Pasiyentlər» is open (3000 × 3000: seconds). Counted by the number of phones worked out (not by
// time): it must grow with the patients, not with their square. The contacts themselves stay the same.
const fs = require("fs"), path = require("path"), vm = require("vm");
const { check } = require("../lib");
module.exports = async () => {
  const src = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const cut = (n) => { const a = src.indexOf("function " + n + "("); check(a >= 0, "function " + n); let d = 0, i = src.indexOf("{", a); for (; i < src.length; i++) { if (src[i] === "{") d++; else if (src[i] === "}" && !--d) break; } return src.slice(a, i + 1); };
  const ix = /var myCIx=null,myCOf=null;/.exec(src);
  const run = (n) => {
    const c = vm.createContext({ calls: 0 });
    vm.runInContext(`var auth={user:{id:"me"}},myC=null,P={};function agentMe(){return true}function patients(){return P}function onePhone(p){return p}function ctNum(p){return p}
      function phoneCore(v){calls++;return String(v||"").replace(/\\D/g,"").replace(/^0/,"")}
      ${ix ? ix[0] + cut("myCHas") : ""};${cut("myContact")};${cut("contactRows")}
      var no=function(i){return "050 "+(2000000+i)};myC=[];for(var i=0;i<${n};i++){P["k"+i]={key:"k"+i,name:"P"+i,phone:no(i),last:"2026-01-01",list:i%10?[]:[{by:"me"}]};if(i%2)myC.push({name:"P"+i,phone:"+994 50 "+(2000000+i)})}
      P.x={key:"x",name:"X",phone:"",list:[]};myC.push({name:"yalnız siyahıda",phone:"050 7654321"});
      phoneCore=(function(f){return function(v){return f(String(v||"").replace("+994 ","0"))}})(phoneCore);`, c);
    const rows = vm.runInContext("contactRows(null,true)", c); return { calls: c.calls, rows, c };
  };
  const a = run(400), b = run(1600);
  // his: every 10th (a booking of his is loaded) and every odd one (in his list), and the one known only from the list
  check(a.rows.length === 40 + 200 + 1, "his patients only, each number once: " + a.rows.length);
  check(!a.rows.some((r) => r[0] === "P2") && a.rows.some((r) => r[0] === "P3") && a.rows.some((r) => r[0] === "P10"), "whose they are");
  // another list (loaded again, another person): the old one is forgotten
  vm.runInContext('myC=[{name:"P2",phone:"050 2000002"}]', a.c);
  check(vm.runInContext('myContact(P.k2)&&!myContact(P.k3)&&myContact(P.k10)&&!myContact(P.x)', a.c), "a new list replaces the old index");
  vm.runInContext("myC=null", a.c); check(!vm.runInContext("myContact(P.k3)", a.c), "no list yet: not his");
  check(b.calls < a.calls * 5, "4 times the patients = about 4 times the work: " + a.calls + " → " + b.calls);
};
if (require.main === module) module.exports().then(() => console.log("ok"), (e) => { console.error(e.message); process.exit(1); });
