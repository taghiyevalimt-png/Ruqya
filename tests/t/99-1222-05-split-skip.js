// a daily break with one day left out; «Bu və sonrakı günlər» from an earlier day puts the break back on that day
const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed(),d1=L.bakuToday(1),d3=L.bakuToday(3);db.appts=[];
db.breaks=[{id:L.uuid(),title:"Namaz",start_time:"13:00",end_time:"14:00",reader_id:null,days:null,date_from:L.bakuToday(-5),date_to:null,skip:[d3],mday:null}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await L.goDay(p,d3);check(await p.locator("#cal .brk").count()===0,"(no break on the left-out day)");
await L.goDay(p,d1);await p.waitForTimeout(400);await p.locator("#cal .brk").first().click();await p.waitForTimeout(500);await p.click('[data-act="brk-edit"]');await p.waitForTimeout(500);await p.fill("#b-start","13:30");await p.click('[data-act="save-break"]');await p.waitForTimeout(300);await p.click('[data-act="brk-scope"][data-id="next"]');await p.waitForTimeout(1200);
await L.goDay(p,d3);await p.waitForTimeout(400);
const n=await p.locator("#cal .brk").count();check(n===0,"the day left out stays free after «this and the following»: breaks on it "+n+", rows "+JSON.stringify(db.breaks.map(b=>[b.start_time,b.date_from,b.date_to,b.skip])));
}finally{await s.close()}};
