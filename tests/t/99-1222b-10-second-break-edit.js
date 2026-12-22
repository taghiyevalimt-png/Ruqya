// «Yalnız bu gün» on two days of a daily break, the second while the first is still on its way: the first day's cut is lost
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const db=L.seed(),d1=L.bakuToday(1),d2=L.bakuToday(2);db.appts=[];
db.breaks=[{id:L.uuid(),title:"Namaz",start_time:"13:00",end_time:"14:00",reader_id:null,days:null,date_from:L.bakuToday(-5),date_to:null,skip:null,mday:null}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await s.context.route(SB+"/rest/v1/breaks*",async r=>{if(r.request().method()==="POST")await new Promise(z=>setTimeout(z,5000));return r.fallback()});
for(const [d,t] of [[d1,"15:00"],[d2,"16:00"]]){await L.goDay(p,d);await p.waitForTimeout(400);await p.locator("#cal .brk").first().click();await p.waitForTimeout(400);await p.click('[data-act="brk-edit"]');await p.waitForTimeout(400);await p.fill("#b-end",t.slice(0,2)+":45");await p.fill("#b-start",t);await p.click('[data-act="save-break"]');await p.waitForTimeout(250);await p.click('[data-act="brk-scope"][data-id="one"]');await p.waitForTimeout(400)}
await p.waitForTimeout(8000);const o=db.breaks.find(b=>b.start_time.slice(0,5)==="13:00");
check(o&&(o.skip||[]).includes(d1)&&(o.skip||[]).includes(d2),"both days are left out of the series: "+JSON.stringify(o&&o.skip)+" (want "+d1+", "+d2+"), rows "+db.breaks.length);
}finally{await s.close()}};
