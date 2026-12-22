// working hours changed on another phone while a full reload is on its way: the reload's older answer wins
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const db=L.seed();db.appts=[];const all=h=>({r:{[L.R1]:{1:h,2:h,3:h,4:h,5:h,6:h,7:h}}});db.app_settings=[{id:"work",value:all(["10:00","20:00"]),updated_at:"2026-12-01T00:00:00Z"}];
const s=await L.open(L.AGENT,{db,rt:true});try{const p=s.page;await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1500);for(let i=0;i<40&&!s.ctl.rtJoined;i++)await p.waitForTimeout(250);
const off=()=>p.evaluate(()=>[].map.call(document.querySelectorAll("#cal .off,#cal .wkoff,#cal [class*=off]"),e=>e.className+e.style.top+"/"+e.style.height).join("|"));const a0=await off();
let rel,held=false;const gate=new Promise(r=>rel=r);await s.context.route(SB+"/rest/v1/appts*",async r=>{if(r.request().method()==="GET"&&!held){held=true;await gate}return r.fallback()});
await p.evaluate(()=>window.dispatchEvent(new Event("online")));for(let i=0;i<50&&!held;i++)await p.waitForTimeout(100);check(held,"(reload on its way)");await p.waitForTimeout(500);
db.app_settings[0].value=all(["14:00","18:00"]);s.ctl.rt("UPDATE","app_settings",Object.assign({},db.app_settings[0]),{id:"work"});await p.waitForTimeout(700);
const a1=await off();check(a1!==a0,"(the live change is on the screen) "+a0);rel();await p.waitForTimeout(1800);const a2=await off();
check(a2===a1,"the new hours stay after the reload; back to the old ones: "+(a2===a0));
}finally{await s.close()}};
