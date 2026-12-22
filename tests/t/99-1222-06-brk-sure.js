// edit a one-day break: the warning «Bu vaxta artıq N qəbul yazılıb» arms «Sil» too — one tap deletes
const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed(),d1=L.bakuToday(1);db.appts[0].date=d1;db.appts[0].time="15:00";
db.breaks=[{id:L.uuid(),title:"Görüş",start_time:"12:00",end_time:"13:00",reader_id:null,days:null,date_from:d1,date_to:d1,skip:null,mday:null}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await L.goDay(p,d1);await p.waitForTimeout(300);await p.locator("#cal .brk").first().click();await p.waitForTimeout(500);await p.click('[data-act="brk-edit"]');await p.waitForTimeout(500);await p.fill("#b-end","16:00");await p.click('[data-act="save-break"]');await p.waitForTimeout(400);
check(/qəbul yazılıb/.test(await p.textContent("#b-err")),"(warned)");await p.waitForTimeout(800);
await p.click('#sheet [data-act="brk-del"]');await p.waitForTimeout(1000);
check(db.breaks.length===1,"«Sil» after the overlap warning still asks «Bir də basın»: breaks left "+db.breaks.length);
}finally{await s.close()}};
