// an edit of a booking older than the loaded weeks fails; after a restart «Geri aç» must open THAT booking, not a new one
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const db=L.seed(),old=L.bakuToday(-100),id=L.uuid();db.appts.push(Object.assign({},db.appts[0],{id,date:old,time:"12:00",name:"Köhnə Pasiyent",phone:"050 777 66 55",note:"",created_by:L.OWNER,created_at:old+"T06:00:00Z",updated_at:old+"T06:00:00Z"}));
for(const mode of (process.env.M||"note,time").split(",")){db.appts.forEach(a=>{if(a.id===id){a.time="12:00";a.note=""}});const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(8000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await L.goDay(p,old);await p.waitForTimeout(1500);await p.locator("#cal .ev").first().click();await p.waitForTimeout(500);await p.click('[data-act="edit-appt"]');await p.locator("#f-note").waitFor();if(mode==="note")await p.fill("#f-note","vacib qeyd");else await p.fill("#f-time","16:00");
let cut=true;await s.context.route(SB+"/rest/v1/appts*",r=>r.request().method()==="PATCH"&&cut?r.abort("connectionreset"):r.fallback());
await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1500);cut=false;
await p.reload();await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(2000);
await p.click('[data-act="draft-open"]');await p.locator("#f-note").waitFor();await p.waitForTimeout(500);await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(700);
if(await p.locator('#sheet [data-act="save-appt"][data-sure]').count()){await p.click('#sheet [data-act="save-appt"]')}await p.waitForTimeout(1500);
const rows=db.appts.filter(a=>a.name==="Köhnə Pasiyent");
check(rows.length===1&&(mode==="note"?rows[0].note==="vacib qeyd":rows[0].time==="16:00"),"("+mode+") the edit reaches the one old booking: "+JSON.stringify(rows.map(a=>[a.id===id?"old":"NEW",a.date,a.time,a.note]))+" on the screen: "+(await p.textContent("body")).replace(/\s+/g," ").match(/(Bu saat|başqa pasiyent|məşğul)[^.]*|$/)[0]);
}finally{await s.close()}}};
