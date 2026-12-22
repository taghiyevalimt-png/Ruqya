// «Qəbul | Fasilə» there and back wipes every kept draft; and the reopened draft closed on «Fasilə» is gone
const L=require("../lib"),{check}=L;
module.exports=async()=>{const d=L.bakuToday(7),dm=+d.slice(8,10)+"."+d.slice(5,7);const s=await L.open(L.AGENT,{db:L.seed()});
try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
const boxes=()=>p.evaluate(()=>[...document.querySelectorAll(".draftbox p")].map(e=>e.textContent)),ls=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("ruqya.draft.v1")||"[]").map(x=>x.v.name));
s.ctl.offline=true;await p.click("#fab");await p.locator("#f-line").waitFor();await p.fill("#f-line","Yusif 050 999 01 02 "+dm+" 19:30 Əli");await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1500);
s.ctl.offline=false;check((await boxes()).length===1,"(the failed booking is kept as a draft)");
const out=[];
// A) a new form, a look at «Fasilə» and back, closed with nothing typed
await p.click("#fab");await p.waitForTimeout(500);await p.click('[data-act="kind"][data-id="brk"]');await p.waitForTimeout(400);await p.click('[data-act="kind"][data-id="appt"]');await p.waitForTimeout(400);await p.click('#sheet [data-act="close"]');await p.waitForTimeout(600);
const a=await ls();if(!a.includes("Yusif"))out.push("A) Qəbul→Fasilə→Qəbul wiped the other booking's draft: "+JSON.stringify(a));
// B) typed, switched to «Fasilə», closed
await p.click("#fab");await p.waitForTimeout(500);await p.fill("#f-name","Nailə");await p.fill("#f-phone","055 999 01 07");await p.click('[data-act="kind"][data-id="brk"]');await p.waitForTimeout(400);await p.click('#sheet [data-act="close"]');await p.waitForTimeout(600);
const b=await ls();if(!b.includes("Nailə"))out.push("B) typed booking closed from «Fasilə» is nowhere: "+JSON.stringify(b));
check(!out.length,out.join(" ;; "));
}finally{await s.close()}};
