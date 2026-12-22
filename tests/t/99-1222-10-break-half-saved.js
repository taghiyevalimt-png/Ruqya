// «Yalnız bu gün» on a repeating break; the line drops between the two requests: the day has no break at all
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const db=L.seed(),d1=L.bakuToday(1);db.appts=[];
db.breaks=[{id:L.uuid(),title:"Namaz",start_time:"13:00",end_time:"14:00",reader_id:null,days:null,date_from:L.bakuToday(-5),date_to:null,skip:null,mday:null}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await L.goDay(p,d1);await p.waitForTimeout(400);await p.locator("#cal .brk").first().click();await p.waitForTimeout(500);await p.click('[data-act="brk-edit"]');await p.waitForTimeout(500);await p.fill("#b-start","13:30");
await s.context.route(SB+"/rest/v1/breaks*",r=>r.request().method()==="POST"?r.abort("connectionreset"):r.fallback());
await p.click('[data-act="save-break"]');await p.waitForTimeout(300);await p.click('[data-act="brk-scope"][data-id="one"]');await p.waitForTimeout(2500);
const form=await p.evaluate(()=>{const e=document.querySelector("#b-start");return e?e.value:null});
check(form==="13:30"||!db.breaks[0].skip,"a failed «only this day» keeps the old break or gives the form back: server "+JSON.stringify(db.breaks.map(b=>[b.start_time,b.skip]))+", form open "+form+", screen "+await p.locator("#cal .brk").count()+" breaks");
}finally{await s.close()}};
