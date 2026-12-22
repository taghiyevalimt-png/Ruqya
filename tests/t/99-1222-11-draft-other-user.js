// a phone shared by two people: B's saved booking wipes the draft A was promised («yazdığınız qəbul itməyib»)
const L=require("../lib"),{check}=L;
module.exports=async()=>{const d=L.bakuToday(7),dm=+d.slice(8,10)+"."+d.slice(5,7);const s=await L.open(L.AGENT,{db:L.seed(),init:[([u,d])=>{if(!sessionStorage.getItem("dr")){sessionStorage.setItem("dr","1");localStorage.setItem("ruqya.draft.v1",JSON.stringify([{k:"kA",u,t:Date.now(),id:null,orig:null,nid:null,v:{name:"Pasiyent A",phone:"050",date:d,time:"10:00"}}]))}},[L.OWNER,d]]});
try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await p.click("#fab");await p.locator("#f-line").waitFor();await p.fill("#f-line","Kamran 050 300 20 10 "+dm+" 14:00 Əli");await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1200);
const ls=await p.evaluate(()=>localStorage.getItem("ruqya.draft.v1"));check(/Pasiyent A/.test(ls||""),"the other account's draft is still on the phone: "+ls);
}finally{await s.close()}};
