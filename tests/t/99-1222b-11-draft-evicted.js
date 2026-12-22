// five failed bookings wait as drafts; a sixth one, saved without trouble, throws the oldest of them away
const L=require("../lib"),{check}=L;
module.exports=async()=>{const d=L.bakuToday(7),dm=+d.slice(8,10)+"."+d.slice(5,7);const s=await L.open(L.AGENT,{db:L.seed()});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await p.evaluate(u=>localStorage.setItem("ruqya.draft.v1",JSON.stringify([1,2,3,4,5].map(i=>({k:"k"+i,u,t:Date.now()-i*1000,id:null,orig:null,nid:null,v:{place:"ofis",service:"Ruqya",readerId:"",dur:"90",date:"",time:"",name:"Uğursuz "+i,phone:"05011100"+i+"0",note:""}})))),L.AGENT);
await p.click("#fab");await p.locator("#f-line").waitFor();await p.fill("#f-line","Leyla 050 999 01 02 "+dm+" 19:30 Əli");await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1500);
check(s.db.appts.some(a=>a.name==="Leyla"),"(saved)");const l=await p.evaluate(()=>JSON.parse(localStorage.getItem("ruqya.draft.v1")||"[]").map(x=>x.v.name));check(l.length===5,"the five unsaved bookings are all still kept: "+l.join(", "));
}finally{await s.close()}};
