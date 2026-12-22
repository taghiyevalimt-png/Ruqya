const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed(),d1=L.bakuToday(1);db.appts=[];
db.breaks=[{id:L.uuid(),title:"Hesabat",start_time:"12:00",end_time:"13:00",reader_id:null,days:null,date_from:d1,date_to:null,skip:null,mday:+d1.slice(8)}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await L.goDay(p,d1);await p.waitForTimeout(300);await p.locator("#cal .brk").first().click();await p.waitForTimeout(500);await p.click('[data-act="brk-edit"]');await p.waitForTimeout(500);await p.fill("#b-title","Hesabat günü");await p.click('[data-act="save-break"]');await p.waitForTimeout(400);
await p.click('[data-act="brk-scope"][data-id="all"]');await p.waitForTimeout(1000);
check(db.breaks[0].mday===+d1.slice(8)&&db.breaks[0].date_to===null,"a renamed monthly break stays monthly: "+JSON.stringify(db.breaks[0]));
}finally{await s.close()}};
