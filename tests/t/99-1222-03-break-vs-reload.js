// a break moved / a specialist renamed on another phone while a full reload is on its way: the reload's older answer wins
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const db=L.seed();db.appts=[];const br={id:L.uuid(),title:"Namaz",start_time:"13:00",end_time:"14:00",reader_id:null,days:null,date_from:null,date_to:null,skip:null,mday:null};db.breaks=[br];
const s=await L.open(L.AGENT,{db,rt:true,clock:Date.now()});
try{const p=s.page;await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1500);for(let i=0;i<40&&!s.ctl.rtJoined;i++)await p.waitForTimeout(250);
const top=()=>p.evaluate(()=>{const b=document.querySelector("#cal .brk");return b?b.style.top:null});const t0=await top();
let rel,held=false;const gate=new Promise(r=>rel=r);const h=async route=>{const u=route.request().url();if(route.request().method()==="GET"&&!held){held=true;await gate}return route.fallback()};
await s.context.route(SB+"/rest/v1/appts*",h);
const br0=Object.assign({},br);
await p.evaluate(()=>window.dispatchEvent(new Event("online")));for(let i=0;i<50&&!held;i++)await p.waitForTimeout(100);check(held,"(reload on its way)");await p.waitForTimeout(500); // the breaks answer is already in, the bookings are still coming
Object.assign(br,{start_time:"16:00",end_time:"17:00"});s.ctl.rt("UPDATE","breaks",Object.assign({},br),{id:br.id});await p.waitForTimeout(700);
const mid=await top();check(mid!==t0,"(the live change is on the screen)");rel();await p.waitForTimeout(1500);const af=await top();
// later periodic checks do not find it either (the number of breaks is the same)
for(let i=0;i<9;i++){await p.clock.fastForward(60000);await p.waitForTimeout(250)}
const lt=await top();
check(af===mid&&lt===mid,"the break moved on another phone stays moved: before "+t0+", live "+mid+", after the reload "+af+", 9 minutes later "+lt);
}finally{await s.close()}};
