// «Kim boşdur»: a session / break to midnight is «00:00-dək», not «23:59-dək»
const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed();db.appts=[Object.assign({},db.appts[0],{date:"2026-12-16",time:"22:30",duration:90})];db.breaks=[{id:L.uuid(),title:"Fasilə",start_time:"20:00",end_time:"23:59",reader_id:L.R2,days:null,date_from:"2026-12-16",date_to:"2026-12-16",skip:null,mday:null}];
const s=await L.open(L.OWNER,{db,clock:"2026-12-16T18:45:00Z"});try{const p=s.page;await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1500);
await p.click('[data-act="free"],[data-act="whofree"],[data-act="free-now"]');await p.waitForTimeout(400);const t=(await p.textContent("#sheet .freel >> nth=0"))+" · "+(await p.textContent("#sheet"));
check(!/23:59/.test(t)&&/00:00-dək/.test(t),"until midnight is written 00:00: "+(t.match(/[^·»]{0,20}23:59-dək[^+]{0,14}/g)||[]).join(" | "));
}finally{await s.close()}};
